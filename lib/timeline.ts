/** Hình học của Calendar theo ngày — hàm THUẦN. Đơn vị: phút trong ngày theo giờ Việt Nam. */
import { BLOCKING_STATUSES, type Booking, type Holiday, type Resource } from './schemas'
import { overlaps } from './slots'
import { hhmmToMin, vnMinuteOfDay, weekdayOf } from './time'

export type Span = { start: number; end: number }

const MIN = 60_000

/** `end`: hết giờ phục vụ. `blockedEnd`: hết giờ dọn dẹp (khoảng chiếm chỗ thật). Có thể > 1440 nếu qua nửa đêm. */
export function bookingSpan(b: Booking): Span & { blockedEnd: number } {
  const start = vnMinuteOfDay(b.startAt)
  const len = (iso: string) => Math.round((Date.parse(iso) - Date.parse(b.startAt)) / MIN)
  return { start, end: start + len(b.endAt), blockedEnd: start + len(b.blockedUntil) }
}

export type DaySchedule = { closed: string | null; open: number; close: number; breakSpan: Span | null }

export function daySchedule(r: Resource, date: string, holidays: Holiday[]): DaySchedule {
  const wd = r.workingHours.find((d) => d.weekday === weekdayOf(date))
  const holiday = holidays.find((h) => h.date === date && (h.resourceId === null || h.resourceId === r.id))
  const none = { open: 0, close: 0, breakSpan: null }
  if (holiday) return { closed: `Nghỉ: ${holiday.reason}`, ...none }
  if (!wd || wd.isOff) return { closed: 'Không làm việc', ...none }
  return {
    closed: null,
    open: hhmmToMin(wd.start),
    close: hhmmToMin(wd.end),
    breakSpan: wd.hasBreak ? { start: hhmmToMin(wd.breakStart), end: hhmmToMin(wd.breakEnd) } : null,
  }
}

/** Trục giờ: bao trọn giờ làm của mọi hàng và mọi đơn, làm tròn ra giờ chẵn */
export function axisRange(schedules: DaySchedule[], spans: Span[]): Span {
  const open = schedules.filter((s) => !s.closed)
  const start = Math.min(...open.map((s) => s.open), ...spans.map((s) => s.start))
  const end = Math.max(...open.map((s) => s.close), ...spans.map((s) => s.end))
  if (!Number.isFinite(start)) return { start: 8 * 60, end: 20 * 60 }
  return { start: Math.floor(start / 60) * 60, end: Math.min(24 * 60, Math.ceil(end / 60) * 60) }
}

/**
 * Xếp làn: đơn đã huỷ / hết hạn có thể trùng giờ với đơn mới đặt vào đúng chỗ đó.
 * Đơn còn chiếm chỗ được ưu tiên làn đầu.
 */
export function assignLanes(bookings: Booking[]): { lanes: Map<number, number>; count: number } {
  const blocking = (b: Booking) => (BLOCKING_STATUSES.includes(b.status) ? 0 : 1)
  const sorted = [...bookings].sort((a, b) => blocking(a) - blocking(b) || a.startAt.localeCompare(b.startAt) || a.id - b.id)
  const rows: Span[][] = []
  const lanes = new Map<number, number>()
  for (const b of sorted) {
    const s = bookingSpan(b)
    let lane = rows.findIndex((row) => row.every((x) => !overlaps(s.start, s.end, x.start, x.end)))
    if (lane < 0) lane = rows.push([]) - 1
    rows[lane].push(s)
    lanes.set(b.id, lane)
  }
  return { lanes, count: Math.max(1, rows.length) }
}

export type DropCheck = { ok: boolean; message: string; /** Các vùng bị chồng lấn, để tô đỏ */ conflicts: Span[] }

/** Kiểm tra vị trí thả khi kéo đơn tới phút `start`. Server vẫn kiểm tra lại. */
export function checkDrop(args: { booking: Booking; start: number; others: Booking[]; schedule: DaySchedule; /** phút hiện tại nếu đang xem hôm nay, -Infinity nếu ngày sau, Infinity nếu ngày đã qua */ nowMin: number }): DropCheck {
  const { booking, start, others, schedule, nowMin } = args
  const own = bookingSpan(booking)
  const end = start + (own.blockedEnd - own.start)
  const bad = (message: string, conflicts: Span[] = [{ start, end }]): DropCheck => ({ ok: false, message, conflicts })

  const hits = others
    .filter((o) => o.id !== booking.id && BLOCKING_STATUSES.includes(o.status))
    .map((o) => ({ o, s: bookingSpan(o) }))
    .filter(({ s }) => overlaps(start, end, s.start, s.blockedEnd))
  if (hits.length) {
    return bad(`Trùng với ${hits.map(({ o }) => o.code).join(', ')}`, hits.map(({ s }) => ({ start: Math.max(start, s.start), end: Math.min(end, s.blockedEnd) })))
  }
  if (schedule.closed) return bad('Ngày này không nhận khách')
  if (start < nowMin) return bad('Giờ này đã qua')
  if (start < schedule.open || end > schedule.close) return bad('Ngoài giờ làm việc (gồm cả thời gian dọn dẹp)')
  const br = schedule.breakSpan
  if (br && overlaps(start, end, br.start, br.end)) return bad('Trùng giờ nghỉ', [{ start: Math.max(start, br.start), end: Math.min(end, br.end) }])
  return { ok: true, message: '', conflicts: [] }
}
