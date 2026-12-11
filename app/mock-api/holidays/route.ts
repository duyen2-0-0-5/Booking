import { handler, ok, parseBody, validationError } from '@/lib/mock/http'
import { getDb, nextId } from '@/lib/mock/store'
import { HolidayInputSchema, type Holiday } from '@/lib/schemas'

export const GET = handler({}, () => {
  const list = [...getDb().holidays].sort((a, b) => a.date.localeCompare(b.date))
  return ok(list)
})

export const POST = handler({ roles: ['ADMIN'] }, async ({ req }) => {
  const input = await parseBody(req, HolidayInputSchema)
  const db = getDb()
  if (input.resourceId !== null && !db.resources.some((r) => r.id === input.resourceId)) {
    throw validationError({ resourceId: 'Phòng/Nhân viên không tồn tại' })
  }
  const dup = db.holidays.some(
    (h) => h.date === input.date && (h.resourceId === input.resourceId || h.resourceId === null),
  )
  if (dup) throw validationError({ date: 'Ngày này đã được đánh dấu nghỉ' })
  const holiday: Holiday = { id: nextId('holiday'), ...input }
  db.holidays.push(holiday)
  return ok(holiday, { status: 201 })
})
