/**
 * Nghiệp vụ đặt lịch của mock. TẤT CẢ hàm ở đây đều ĐỒNG BỘ (không async)
 * để route handler có thể "kiểm tra rồi ghi" trong một đoạn không có await.
 */
import { nextStatus, policyRemainingMs, type BookingAction } from '@/lib/booking-state'
import { BLOCKING_STATUSES, type Booking, type BookingService, type Resource, type Service } from '@/lib/schemas'
import { computeSlots, summarizeServices, type DayAvailability, type Interval } from '@/lib/slots'
import { addDays, vnDateString, weekdayOf } from '@/lib/time'
import { HttpError, notFound, validationError, type AuthUser } from './http'
import { expireOverdue } from './expire'
import { addLog, touch, type Actor } from './journal'
import { getDb } from './store'

export const HOLD_TTL_SEC = 5 * 60
export const MAX_DAYS_AHEAD = 60

export function resolveResource(id: number): Resource {
  const r = getDb().resources.find((x) => x.id === id)
  if (!r) throw validationError({ resourceId: 'Phòng/Nhân viên không tồn tại' })
  return r
}

export function resolveServices(ids: number[]): Service[] {
  const unique = [...new Set(ids)]
  const list = unique.map((id) => getDb().services.find((s) => s.id === id))
  if (list.some((s) => !s || !s.active)) throw validationError({ serviceIds: 'Có dịch vụ không tồn tại hoặc đã ngừng' })
  return list as Service[]
}

type BusyOpts = {
  /** Bỏ qua chính đơn đang dời lịch */
  excludeBookingId?: number
  /** Giữ chỗ của chính người này không chặn họ */
  viewerId?: number
}

export function busyIntervals(resourceId: number, opts: BusyOpts = {}): Interval[] {
  const db = getDb()
  const now = Date.now()
  const fromBookings = db.bookings
    .filter((b) => b.resourceId === resourceId && b.id !== opts.excludeBookingId && BLOCKING_STATUSES.includes(b.status))
    .map((b) => ({ start: Date.parse(b.startAt), end: Date.parse(b.blockedUntil) }))
  const fromHolds = [...db.holds.values()]
    .filter((h) => h.resourceId === resourceId && h.expiresAt > now && h.userId !== opts.viewerId)
    .map((h) => ({ start: Date.parse(h.startAt), end: Date.parse(h.blockedUntil) }))
  return [...fromBookings, ...fromHolds]
}

export function availabilityFor(resource: Resource, date: string, services: BookingService[], opts: BusyOpts = {}): DayAvailability {
  expireOverdue()
  const db = getDb()
  const sum = summarizeServices(services)
  const holiday = db.holidays.find((h) => h.date === date && (h.resourceId === null || h.resourceId === resource.id))
  return computeSlots({
    date,
    workingDay: resource.workingHours.find((d) => d.weekday === weekdayOf(date)),
    holiday,
    active: resource.active,
    busy: busyIntervals(resource.id, opts),
    durationMin: sum.durationMin,
    cleanupMin: sum.cleanupMin,
    nowMs: Date.now(),
  })
}

/**
 * Kiểm tra slot có đặt được không. Ném:
 *  - 409 BOOKING_SLOT_TAKEN  nếu bị đơn/giữ chỗ khác chiếm,
 *  - 400 VALIDATION_ERROR    nếu giờ không hợp lệ (quá khứ, giờ nghỉ, ngoài giờ làm...).
 */
export function assertSlotBookable(resource: Resource, services: BookingService[], startAt: string, opts: BusyOpts = {}) {
  const date = vnDateString(startAt)
  const today = vnDateString()
  if (date < today) throw validationError({ startAt: 'Không thể đặt giờ trong quá khứ' })
  if (date > addDays(today, MAX_DAYS_AHEAD)) throw validationError({ startAt: `Chỉ đặt được trong ${MAX_DAYS_AHEAD} ngày tới` })
  const day = availabilityFor(resource, date, services, opts)
  if (day.closed) throw validationError({ startAt: 'Ngày này không nhận khách' })
  const slot = day.slots.find((s) => Date.parse(s.start) === Date.parse(startAt))
  if (!slot) throw validationError({ startAt: 'Giờ bắt đầu không hợp lệ (bước 15 phút trong giờ làm)' })
  if (slot.reason === 'TAKEN') {
    throw new HttpError(409, 'BOOKING_SLOT_TAKEN', 'Khung giờ này vừa có người đặt. Vui lòng chọn giờ khác.', { startAt })
  }
  if (!slot.available) throw validationError({ startAt: 'Khung giờ không khả dụng' })
  return { date, summary: summarizeServices(services) }
}

/* ------------------------------- Đọc / sửa đơn ------------------------------- */

/** Khách chỉ thấy đơn của mình. Đơn của người khác trả 404 (không để lộ là có tồn tại). */
export function findBooking(id: number, user: Pick<AuthUser, 'id' | 'role'>): Booking {
  const b = getDb().bookings.find((x) => x.id === id)
  if (!b || (user.role === 'CUSTOMER' && b.customerId !== user.id)) throw notFound('Đơn đặt lịch')
  return b
}

/** Optimistic locking. Kiểm tra TRƯỚC mọi luật khác: dữ liệu FE đang cầm đã cũ thì các luật kia vô nghĩa. */
export function assertVersion(b: Booking, version: number) {
  if (b.version !== version) {
    throw new HttpError(409, 'BOOKING_VERSION_CONFLICT', 'Đơn vừa được người khác cập nhật', { currentVersion: b.version, currentStatus: b.status })
  }
}

/** Khách huỷ/dời khi còn dưới 2 tiếng => 403. Admin/Staff được làm mọi lúc. */
export function assertPolicy(b: Booking, user: Pick<AuthUser, 'role'>) {
  if (user.role === 'CUSTOMER' && policyRemainingMs(b.startAt, Date.now()) < 0) {
    throw new HttpError(403, 'BOOKING_POLICY_VIOLATION', 'Chỉ được huỷ hoặc dời lịch trước giờ hẹn ít nhất 2 tiếng')
  }
}

export function invalidTransition(b: Booking) {
  return new HttpError(400, 'BOOKING_INVALID_TRANSITION', 'Không thể thực hiện thao tác này với trạng thái hiện tại của đơn', { currentStatus: b.status })
}

export function applyTransition(b: Booking, action: BookingAction, actor: Actor, reason?: string) {
  const to = nextStatus(b.status, action)
  if (!to) throw invalidTransition(b)
  const from = b.status
  b.status = to
  touch(b)
  addLog(b, actor, { action, from, reason })
}

export function applyReschedule(b: Booking, startAt: string, actor: Actor) {
  const oldStartAt = b.startAt
  const delta = Date.parse(startAt) - Date.parse(oldStartAt)
  const shift = (iso: string) => new Date(Date.parse(iso) + delta).toISOString()
  b.startAt = shift(b.startAt)
  b.endAt = shift(b.endAt)
  b.blockedUntil = shift(b.blockedUntil)
  touch(b)
  addLog(b, actor, { action: 'RESCHEDULE', from: b.status, oldStartAt, newStartAt: b.startAt })
}
