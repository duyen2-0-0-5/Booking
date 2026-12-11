import { z } from 'zod'
import { handler, ok, parseBody } from '@/lib/mock/http'
import { getDb, resetDb } from '@/lib/mock/store'

const PatchSchema = z
  .object({
    latency: z.boolean(),
    errorRate: z.number().min(0).max(1),
    accessTokenTtlSec: z.number().int().min(5).max(86_400),
    reset: z.boolean(),
  })
  .partial()

/** Đọc cấu hình mock hiện tại (dùng cho bảng Mock settings) */
export const GET = handler({ auth: false, chaos: false }, () => ok(getDb().config))

/** Đổi cấu hình mock lúc chạy. `reset: true` để seed lại toàn bộ dữ liệu. */
export const PATCH = handler({ auth: false, chaos: false }, async ({ req }) => {
  const { reset, ...patch } = await parseBody(req, PatchSchema)
  if (reset) {
    // Giữ nguyên cấu hình và các phiên đăng nhập, chỉ seed lại dữ liệu nghiệp vụ
    const { config, sessions } = getDb()
    resetDb()
    Object.assign(getDb().config, config)
    getDb().sessions = sessions
  }
  Object.assign(getDb().config, patch)
  return ok(getDb().config)
})
