import { handler, ok, parseBody, validationError } from '@/lib/mock/http'
import { getDb, nextId } from '@/lib/mock/store'
import { HolidayInputSchema, type Holiday } from '@/lib/schemas'
import { vnDateString } from '@/lib/time'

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
  if (input.date < vnDateString()) throw validationError({ date: 'Ngày này đã qua' })
  // Quy tắc: trong 1 ngày, "nghỉ toàn cơ sở" và "nghỉ riêng" không được cùng tồn tại (chặn cả 2 chiều).
  // Nhờ vậy mỗi resource có tối đa 1 bản ghi nghỉ mỗi ngày, hàm tính slot khỏi phải xử lý chồng lấn.
  const sameDay = db.holidays.filter((h) => h.date === input.date)
  if (sameDay.some((h) => h.resourceId === null)) {
    throw validationError({ date: 'Ngày này toàn cơ sở đã nghỉ' })
  }
  if (input.resourceId === null && sameDay.length > 0) {
    const names = sameDay.map((h) => db.resources.find((r) => r.id === h.resourceId)?.name ?? `#${h.resourceId}`)
    throw validationError({ date: `Ngày này đã có lịch nghỉ riêng (${names.join(', ')}). Hãy xoá trước khi thêm nghỉ toàn cơ sở.` })
  }
  if (sameDay.some((h) => h.resourceId === input.resourceId)) {
    throw validationError({ date: 'Phòng/Nhân viên này đã nghỉ ngày này' })
  }
  const holiday: Holiday = { id: nextId('holiday'), ...input }
  db.holidays.push(holiday)
  return ok(holiday, { status: 201 })
})
