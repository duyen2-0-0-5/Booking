import { handler, notFound, ok, parseBody, parseId, validationError } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { ActivePatchSchema, ServiceInputSchema } from '@/lib/schemas'

type P = { id: string }

function find(id: number) {
  const s = getDb().services.find((x) => x.id === id)
  if (!s) throw notFound('Dịch vụ')
  return s
}

export const GET = handler<P>({}, ({ params }) => ok(find(parseId(params.id))))

export const PUT = handler<P>({ roles: ['ADMIN'] }, async ({ req, params }) => {
  const s = find(parseId(params.id))
  const input = await parseBody(req, ServiceInputSchema)
  if (getDb().services.some((x) => x.id !== s.id && x.name.toLowerCase() === input.name.toLowerCase())) {
    throw validationError({ name: 'Tên dịch vụ đã tồn tại' })
  }
  Object.assign(s, input)
  return ok(s)
})

/** Bật/tắt nhanh trạng thái hoạt động */
export const PATCH = handler<P>({ roles: ['ADMIN'] }, async ({ req, params }) => {
  const s = find(parseId(params.id))
  const { active } = await parseBody(req, ActivePatchSchema)
  s.active = active
  return ok(s)
})

export const DELETE = handler<P>({ roles: ['ADMIN'] }, ({ params }) => {
  const id = parseId(params.id)
  const db = getDb()
  find(id)
  db.services = db.services.filter((x) => x.id !== id)
  return ok({ id })
})
