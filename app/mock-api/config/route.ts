import { z } from 'zod'
import type { NextRequest } from 'next/server'
import { authenticate, forbidden, handler, HttpError, ok, parseBody } from '@/lib/mock/http'
import { notifyChange } from '@/lib/mock/journal'
import { getDb, resetDb } from '@/lib/mock/store'

const PatchSchema = z
  .object({
    latency: z.boolean(),
    errorRate: z.number().min(0).max(1),
    accessTokenTtlSec: z.number().int().min(5).max(86_400),
    pendingTtlSec: z.number().int().min(5).max(86_400),
    reset: z.boolean(),
  })
  .partial()

/** Dev, hoặc máy local chạy `next start` có MOCK_ALLOW_CONFIG=true để test: ai cũng đổi được */
const isOpen = () => process.env.NODE_ENV !== 'production' || process.env.MOCK_ALLOW_CONFIG === 'true'

/**
 * Bản production (ví dụ demo trên Vercel): chỉ ADMIN được đổi cấu hình hoặc seed lại dữ liệu.
 * Không đăng nhập / sai role đều trả 403. Riêng token hết hạn giữ nguyên 401 để FE refresh được.
 */
async function assertCanEdit(req: NextRequest) {
  if (isOpen()) return
  const user = await authenticate(req).catch((e) => {
    if (e instanceof HttpError && e.code === 'AUTH_TOKEN_EXPIRED') throw e
    return null
  })
  if (user?.role !== 'ADMIN') throw forbidden()
}

/** Đọc cấu hình mock (mở cho mọi người). `editable` cho MockPanel biết có được đổi hay không. */
export const GET = handler({ auth: false, chaos: false }, async ({ req }) => {
  const editable = await assertCanEdit(req).then(
    () => true,
    (e) => e instanceof HttpError && e.code === 'AUTH_TOKEN_EXPIRED',
  )
  return ok({ ...getDb().config, editable })
})

/** Đổi cấu hình mock lúc chạy. `reset: true` để seed lại toàn bộ dữ liệu. */
export const PATCH = handler({ auth: false, chaos: false }, async ({ req }) => {
  await assertCanEdit(req)
  const { reset, ...patch } = await parseBody(req, PatchSchema)
  if (reset) {
    // Giữ nguyên cấu hình và các phiên đăng nhập, chỉ seed lại dữ liệu nghiệp vụ
    const { config, sessions } = getDb()
    resetDb()
    Object.assign(getDb().config, config)
    getDb().sessions = sessions
  }
  Object.assign(getDb().config, patch)
  if (reset) notifyChange()
  return ok({ ...getDb().config, editable: true })
})
