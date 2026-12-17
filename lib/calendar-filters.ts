import { z } from 'zod'
import { BookingStatusSchema, VnDateSchema, type BookingStatus } from './schemas'
import { vnDateString } from './time'

/** Bộ lọc Calendar trên URL: ?date=2026-12-10&status=PENDING,CONFIRMED&resources=1,3 */
export type CalendarFilters = { date: string; status: BookingStatus[]; resources: number[] }

const list = (v: unknown) => (typeof v === 'string' && v ? v.split(',') : [])

/** Giá trị sai trên URL thì bỏ qua, không làm hỏng trang */
export function parseCalendarFilters(sp: Record<string, string | string[] | undefined>): CalendarFilters {
  const date = VnDateSchema.safeParse(sp.date)
  return {
    date: date.success ? date.data : vnDateString(),
    status: BookingStatusSchema.options.filter((s) => list(sp.status).includes(s)),
    resources: [...new Set(list(sp.resources).map(Number))].filter((n) => z.int().positive().safeParse(n).success).sort((a, b) => a - b),
  }
}

export function calendarPath({ date, status, resources }: CalendarFilters) {
  const q = new URLSearchParams({ from: date, to: date })
  if (status.length) q.set('status', status.join(','))
  if (resources.length) q.set('resourceIds', resources.join(','))
  return `/bookings/calendar?${q}`
}
