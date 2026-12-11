import type { Holiday, Resource, Service, WorkingDay } from '@/lib/schemas'
import type { Role } from '@/lib/schemas'
import { addDays, vnDateString } from '@/lib/time'

export type UserRecord = { id: number; email: string; name: string; role: Role; password: string }

export const seedUsers = (): UserRecord[] => [
  { id: 1, email: 'admin@demo.vn', name: 'Quản trị viên', role: 'ADMIN', password: '123456' },
  { id: 2, email: 'staff@demo.vn', name: 'Lễ tân Hoà', role: 'STAFF', password: '123456' },
  { id: 3, email: 'customer@demo.vn', name: 'Khách hàng Demo', role: 'CUSTOMER', password: '123456' },
]

export const seedServices = (): Service[] => [
  { id: 1, name: 'Cắt tóc tạo kiểu', description: 'Tư vấn, cắt và sấy tạo kiểu', durationMin: 30, cleanupMin: 10, price: 120_000, active: true },
  { id: 2, name: 'Gội đầu dưỡng sinh', description: 'Gội thảo dược, massage cổ vai gáy', durationMin: 45, cleanupMin: 10, price: 180_000, active: true },
  { id: 3, name: 'Massage body đá nóng', description: 'Thư giãn toàn thân với đá bazan', durationMin: 60, cleanupMin: 15, price: 450_000, active: true },
  { id: 4, name: 'Massage chân', description: 'Bấm huyệt bàn chân', durationMin: 45, cleanupMin: 10, price: 250_000, active: true },
  { id: 5, name: 'Chăm sóc da mặt', description: 'Làm sạch sâu, đắp mặt nạ', durationMin: 60, cleanupMin: 15, price: 380_000, active: true },
  { id: 6, name: 'Nhuộm tóc', description: 'Màu nhuộm hữu cơ', durationMin: 90, cleanupMin: 15, price: 650_000, active: true },
  { id: 7, name: 'Làm móng tay', description: 'Cắt da, sơn gel', durationMin: 40, cleanupMin: 10, price: 150_000, active: true },
  { id: 8, name: 'Xông hơi thảo dược', description: 'Tạm ngưng để bảo trì phòng xông', durationMin: 30, cleanupMin: 20, price: 200_000, active: false },
]

const day = (weekday: number, start: string, end: string, br: [string, string] | null, isOff = false): WorkingDay => ({
  weekday,
  isOff,
  start,
  end,
  hasBreak: !!br,
  breakStart: br?.[0] ?? '12:00',
  breakEnd: br?.[1] ?? '13:00',
})

/** Thứ 2 - Thứ 7 làm việc, nghỉ trưa; Chủ nhật tuỳ resource */
const week = (start: string, end: string, br: [string, string], sundayOff: boolean): WorkingDay[] =>
  [0, 1, 2, 3, 4, 5, 6].map((wd) =>
    wd === 0 ? day(0, '09:00', '17:00', null, sundayOff) : day(wd, start, end, br),
  )

export const seedResources = (): Resource[] => [
  { id: 1, name: 'Phòng VIP 1', type: 'ROOM', description: 'Phòng riêng, có bồn ngâm', active: true, workingHours: week('08:00', '20:00', ['12:00', '13:00'], false) },
  { id: 2, name: 'Phòng Thường 2', type: 'ROOM', description: 'Phòng đôi tiêu chuẩn', active: true, workingHours: week('08:00', '18:00', ['12:00', '13:00'], true) },
  { id: 3, name: 'KTV Lan Anh', type: 'STAFF', description: 'Chuyên tóc và da mặt', active: true, workingHours: week('09:00', '18:00', ['12:00', '13:30'], true) },
  { id: 4, name: 'KTV Minh Tuấn', type: 'STAFF', description: 'Chuyên massage trị liệu', active: true, workingHours: week('10:00', '21:00', ['14:00', '15:00'], false) },
  { id: 5, name: 'KTV Thu Hà', type: 'STAFF', description: 'Chuyên làm móng', active: true, workingHours: week('08:30', '17:30', ['11:30', '12:30'], true) },
]

export const seedHolidays = (): Holiday[] => {
  const today = vnDateString()
  return [
    { id: 1, date: addDays(today, 6), resourceId: 4, reason: 'KTV Minh Tuấn nghỉ phép' },
    { id: 2, date: addDays(today, 20), resourceId: null, reason: 'Bảo trì toàn bộ cơ sở' },
  ]
}
