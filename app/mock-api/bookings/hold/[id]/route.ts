import { handler, ok } from '@/lib/mock/http'
import { notifyChange } from '@/lib/mock/journal'
import { getDb } from '@/lib/mock/store'

type P = { id: string }

/** Huỷ giữ chỗ (khi đổi giờ hoặc rời trang). Luôn 200 để client gọi "best effort". */
export const DELETE = handler<P>({ chaos: false }, ({ params, user }) => {
  const { holds } = getDb()
  const h = holds.get(params.id)
  if (h && h.userId === user.id) {
    holds.delete(params.id)
    notifyChange()
  }
  return ok({ released: true })
})
