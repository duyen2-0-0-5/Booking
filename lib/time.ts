/**
 * Tiện ích thời gian. Quy ước:
 *  - API nhận/trả ISO-8601 UTC.
 *  - Hiển thị LUÔN theo giờ Việt Nam (Asia/Ho_Chi_Minh), bất kể múi giờ của máy.
 *  - Việt Nam là UTC+7 cố định (không có giờ mùa hè) nên quy đổi bằng phép cộng/trừ là an toàn.
 */
export const VN_TZ = 'Asia/Ho_Chi_Minh'
export const VN_OFFSET_MIN = 7 * 60
const DAY_MS = 86_400_000

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: VN_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** 'YYYY-MM-DD' theo giờ Việt Nam */
export function vnDateString(d: Date | number | string = Date.now()): string {
  return dateFmt.format(new Date(d))
}

/** Thứ trong tuần (0 = CN) của một ngày 'YYYY-MM-DD' */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) + n * DAY_MS).toISOString().slice(0, 10)
}

/** Mọi ngày từ `from` đến `to`, gồm cả 2 đầu */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

/** Ngày VN + số phút trong ngày (VN) => Date (UTC) */
export function vnToUtc(date: string, minuteOfDay: number): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 0, minuteOfDay - VN_OFFSET_MIN))
}

/** Số phút trong ngày (giờ VN) của một thời điểm */
export function vnMinuteOfDay(d: Date | string | number): number {
  const t = new Date(d).getTime() + VN_OFFSET_MIN * 60_000
  return Math.floor(((t % DAY_MS) + DAY_MS) % DAY_MS / 60_000)
}

export function hhmmToMin(s: string): number {
  const [h, m] = s.split(':').map(Number)
  return h * 60 + m
}

export function minToHhmm(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

const timeFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: VN_TZ, hour: '2-digit', minute: '2-digit', hour12: false })
const dayFmt = new Intl.DateTimeFormat('vi-VN', { timeZone: VN_TZ, weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
const dtFmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TZ, hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false,
})

export const formatVnTime = (d: Date | string | number) => timeFmt.format(new Date(d))
export const formatVnDateTime = (d: Date | string | number) => dtFmt.format(new Date(d))
/** Định dạng ngày 'YYYY-MM-DD' (đã là ngày VN) => "T4, 10/12/2026" */
export const formatVnDay = (date: string) => dayFmt.format(vnToUtc(date, 12 * 60))

export const WEEKDAY_LABELS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy']
