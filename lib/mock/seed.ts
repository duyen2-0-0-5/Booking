import type { Holiday, Resource, Service, WorkingDay } from '@/lib/schemas'
import type { Role } from '@/lib/schemas'
import type { Booking, BookingLog, BookingStatus } from '@/lib/schemas'
import { computeSlots, summarizeServices } from '@/lib/slots'
import { addDays, hhmmToMin, vnDateString, vnToUtc, weekdayOf } from '@/lib/time'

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

/* ------------------------------ Đơn mẫu ------------------------------ */


export function bookingCode(id: number) {
  return `BK${String(id).padStart(5, '0')}`
}

/** Dựng 1 đơn hoàn chỉnh từ dữ liệu tối thiểu */
export function buildBooking(args: {
  id: number
  customer: { id: number; name: string }
  resource: Resource
  services: Service[]
  start: Date
  status: BookingStatus
  note?: string
  createdAt?: Date
}): Booking {
  const sum = summarizeServices(args.services)
  const startMs = args.start.getTime()
  const created = (args.createdAt ?? new Date()).toISOString()
  return {
    id: args.id,
    code: bookingCode(args.id),
    customerId: args.customer.id,
    customerName: args.customer.name,
    resourceId: args.resource.id,
    resourceName: args.resource.name,
    services: args.services.map(({ id, name, durationMin, cleanupMin, price }) => ({ id, name, durationMin, cleanupMin, price })),
    totalPrice: sum.price,
    totalDurationMin: sum.durationMin,
    startAt: new Date(startMs).toISOString(),
    endAt: new Date(startMs + sum.durationMin * 60_000).toISOString(),
    blockedUntil: new Date(startMs + (sum.durationMin + sum.cleanupMin) * 60_000).toISOString(),
    status: args.status,
    version: 1,
    note: args.note ?? '',
    createdAt: created,
    updatedAt: created,
  }
}

/** Số ngẫu nhiên có hạt giống cố định => mỗi lần seed ra cùng một bộ dữ liệu, dễ kiểm thử */
function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Khách vãng lai (không có tài khoản đăng nhập) để bảng đơn của Admin giống thật */
const WALK_INS = ['Nguyễn Thu Trang', 'Trần Quốc Bảo', 'Lê Hoàng My', 'Phạm Gia Huy', 'Võ Thanh Tâm', 'Đặng Minh Châu', 'Bùi Khánh Linh', 'Hoàng Đức Anh', 'Phan Ngọc Hân', 'Đỗ Tuấn Kiệt', 'Ngô Bảo Trâm']
const DEMO_CUSTOMER = { id: 3, name: 'Khách hàng Demo' }

export const SEED_RANDOM = { count: 200, pastDays: 30, futureDays: 4 }

export function seedBookings(services: Service[], resources: Resource[]): { bookings: Booking[]; logs: BookingLog[] } {
  const bookings: Booking[] = []
  const logs: BookingLog[] = []
  const now = Date.now()
  const today = vnDateString(now)

  const add = (args: { customer: { id: number; name: string }; resource: Resource; svc: Service[]; start: Date; status: BookingStatus; createdAt: Date; note?: string }) => {
    const b = buildBooking({ id: bookings.length + 1, customer: args.customer, resource: args.resource, services: args.svc, start: args.start, status: args.status, createdAt: args.createdAt, note: args.note })
    const log = (l: Pick<BookingLog, 'actorName' | 'actorRole' | 'action' | 'from' | 'to'> & { reason?: string }, at: number) =>
      logs.push({ id: logs.length + 1, bookingId: b.id, reason: '', ...l, at: new Date(Math.min(at, now)).toISOString() })
    const created = args.createdAt.getTime()
    const staff = { actorName: 'Lễ tân Hoà', actorRole: 'STAFF' as const }
    log({ actorName: args.customer.name, actorRole: 'CUSTOMER', action: 'CREATE', from: null, to: 'PENDING' }, created)
    if (args.status === 'EXPIRED') log({ actorName: 'Hệ thống', actorRole: 'SYSTEM', action: 'EXPIRE', from: 'PENDING', to: 'EXPIRED', reason: 'Quá hạn xác nhận' }, created + 15 * 60_000)
    else if (args.status !== 'PENDING') {
      log({ ...staff, action: 'CONFIRM', from: 'PENDING', to: 'CONFIRMED' }, created + 5 * 60_000)
      const end = Date.parse(b.endAt)
      if (args.status === 'COMPLETED') log({ ...staff, action: 'COMPLETE', from: 'CONFIRMED', to: 'COMPLETED' }, end)
      if (args.status === 'NO_SHOW') log({ ...staff, action: 'NO_SHOW', from: 'CONFIRMED', to: 'NO_SHOW' }, end)
      if (args.status === 'CANCELLED') log({ ...staff, action: 'CANCEL', from: 'CONFIRMED', to: 'CANCELLED', reason: 'Khách báo bận' }, created + 60 * 60_000)
    }
    const mine = logs.filter((l) => l.bookingId === b.id)
    b.version = mine.length
    b.updatedAt = mine[mine.length - 1].at
    bookings.push(b)
  }

  const svc = (ids: number[]) => ids.map((id) => services.find((s) => s.id === id)!)
  const res = (id: number) => resources.find((r) => r.id === id)!

  // 1) Hai đơn sát giờ để thử quy tắc 2 tiếng (cố ý không theo bước 15 phút, có thể ngoài giờ làm)
  const minutesFromNow = (m: number) => new Date(Math.ceil(now / 60_000) * 60_000 + m * 60_000)
  const yesterday = new Date(now - 86_400_000)
  add({ customer: DEMO_CUSTOMER, resource: res(2), svc: svc([1]), start: minutesFromNow(122), status: 'CONFIRMED', createdAt: yesterday, note: 'Đơn mẫu: ~2 phút nữa là hết hạn huỷ/dời' })
  add({ customer: DEMO_CUSTOMER, resource: res(5), svc: svc([7]), start: minutesFromNow(60), status: 'CONFIRMED', createdAt: yesterday, note: 'Đơn mẫu: còn dưới 2 tiếng, đã khoá huỷ/dời' })

  // 2) Vài đơn cố định trong 3 ngày tới để Slot Picker có slot "Đã có người đặt"
  const plan: [day: number, res: number, time: string, svc: number[]][] = [
    [1, 3, '09:00', [1]],
    [1, 3, '10:00', [5]],
    [1, 4, '10:00', [3]],
    [1, 1, '15:00', [3, 4]],
    [2, 3, '14:00', [2]],
    [2, 5, '09:00', [7]],
    [3, 1, '08:00', [5]],
  ]
  for (const [d, r, time, ids] of plan) {
    const date = addDays(today, d)
    if (res(r).workingHours.find((x) => x.weekday === weekdayOf(date))?.isOff) continue
    add({ customer: DEMO_CUSTOMER, resource: res(r), svc: svc(ids), start: vnToUtc(date, hhmmToMin(time)), status: 'CONFIRMED', createdAt: yesterday })
  }

  // 3) Đơn ngẫu nhiên, luôn đặt vào slot hợp lệ và không chồng nhau
  const rnd = mulberry32(2026)
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const active = services.filter((s) => s.active)
  const fixed = bookings.length
  for (let tries = 0; bookings.length < fixed + SEED_RANDOM.count && tries < SEED_RANDOM.count * 10; tries++) {
    // 12 đơn đầu dồn vào hôm nay để Calendar mở ra là có dữ liệu
    const day = tries < 12 ? 0 : Math.floor(rnd() * (SEED_RANDOM.pastDays + SEED_RANDOM.futureDays + 1)) - SEED_RANDOM.pastDays
    const date = addDays(today, day)
    const resource = pick(resources)
    const chosen = rnd() < 0.3 ? [...new Set([pick(active), pick(active)])] : [pick(active)]
    const sum = summarizeServices(chosen)
    const open = computeSlots({
      date,
      workingDay: resource.workingHours.find((x) => x.weekday === weekdayOf(date)),
      busy: bookings.filter((b) => b.resourceId === resource.id).map((b) => ({ start: Date.parse(b.startAt), end: Date.parse(b.blockedUntil) })),
      durationMin: sum.durationMin,
      cleanupMin: sum.cleanupMin,
      nowMs: 0,
    }).slots.filter((s) => s.available)
    if (!open.length) continue
    const start = new Date(pick(open).start)
    const p = rnd()
    const upcoming = start.getTime() + sum.durationMin * 60_000 > now
    const status: BookingStatus = upcoming ? (start.getTime() > now && p > 0.8 ? 'PENDING' : 'CONFIRMED') : p < 0.8 ? 'COMPLETED' : p < 0.88 ? 'CANCELLED' : p < 0.95 ? 'NO_SHOW' : 'EXPIRED'
    const i = Math.floor(rnd() * (WALK_INS.length + 1))
    const customer = i === WALK_INS.length ? DEMO_CUSTOMER : { id: 101 + i, name: WALK_INS[i] }
    const createdAt = status === 'PENDING' ? new Date(now - 60_000) : new Date(Math.min(start.getTime(), now) - 86_400_000)
    add({ customer, resource, svc: chosen, start, status, createdAt })
  }
  return { bookings, logs }
}
