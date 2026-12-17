import { handler, ok, notFound } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { publicUser } from '@/lib/mock/auth'

export const GET = handler({}, ({ user }) => {
  const u = getDb().users.find((x) => x.id === user.id)
  if (!u) throw notFound('Người dùng')
  return ok(publicUser(u))
})
