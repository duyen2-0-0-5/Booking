import { handler, HttpError, notFound, ok, parseBody, parseId, validationError } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { ActivePatchSchema, ResourceInputSchema } from '@/lib/schemas'

type P = { id: string }

function findResource(id: number) {
  const r = getDb().resources.find((x) => x.id === id)
  if (!r) throw notFound('Phòng/Nhân viên')
  return r
}

export const GET = handler<P>({}, ({ params }) => ok(findResource(parseId(params.id))))

export const PUT = handler<P>({ roles: ['ADMIN'] }, async ({ req, params }) => {
  const r = findResource(parseId(params.id))
  const input = await parseBody(req, ResourceInputSchema)
  if (getDb().resources.some((x) => x.id !== r.id && x.name.toLowerCase() === input.name.toLowerCase())) {
    throw validationError({ name: 'Tên đã tồn tại' })
  }
  Object.assign(r, input)
  return ok(r)
})

export const PATCH = handler<P>({ roles: ['ADMIN'] }, async ({ req, params }) => {
  const r = findResource(parseId(params.id))
  const { active } = await parseBody(req, ActivePatchSchema)
  r.active = active
  return ok(r)
})

export const DELETE = handler<P>({ roles: ['ADMIN'] }, ({ params }) => {
  const id = parseId(params.id)
  const r = findResource(id)
  const db = getDb()
  // Xoá thì đơn cũ mất chỗ hiển thị trên lịch và báo cáo => chỉ cho tạm ngưng
  if (db.bookings.some((b) => b.resourceId === id)) {
    throw new HttpError(409, 'RESOURCE_IN_USE', `“${r.name}” đã có đơn đặt lịch nên không xoá được. Hãy tắt nhận khách thay vì xoá.`)
  }
  db.resources = db.resources.filter((x) => x.id !== id)
  db.holidays = db.holidays.filter((h) => h.resourceId !== id)
  return ok({ id })
})
