import { handler, ok, parseBody, validationError } from '@/lib/mock/http'
import { getDb, nextId } from '@/lib/mock/store'
import { ServiceInputSchema, type Service } from '@/lib/schemas'

/** GET /mock-api/services?active=true */
export const GET = handler({}, ({ req }) => {
  const onlyActive = req.nextUrl.searchParams.get('active') === 'true'
  const list = getDb().services.filter((s) => !onlyActive || s.active)
  return ok(list)
})

export const POST = handler({ roles: ['ADMIN'] }, async ({ req }) => {
  const input = await parseBody(req, ServiceInputSchema)
  const db = getDb()
  // Luật chỉ có ở server (FE không kiểm tra được): tên không được trùng
  if (db.services.some((s) => s.name.toLowerCase() === input.name.toLowerCase())) {
    throw validationError({ name: 'Tên dịch vụ đã tồn tại' })
  }
  const service: Service = { id: nextId('service'), ...input }
  db.services.push(service)
  return ok(service, { status: 201 })
})
