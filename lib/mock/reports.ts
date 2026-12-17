/** Tính báo cáo — hàm THUẦN để test được. Chỉ tính đơn COMPLETED, "ngày" là ngày theo giờ Việt Nam. */
import type { Booking, Holiday, OccupancyRow, Resource, RevenueReport } from '@/lib/schemas'
import { eachDay, hhmmToMin, vnDateString, weekdayOf } from '@/lib/time'

const completedIn = (bookings: Booking[], from: string, to: string) =>
  bookings.flatMap((b) => {
    const date = vnDateString(b.startAt)
    return b.status === 'COMPLETED' && date >= from && date <= to ? [{ b, date }] : []
  })

export function revenueByDay(bookings: Booking[], from: string, to: string): RevenueReport {
  const days = new Map(eachDay(from, to).map((date) => [date, { date, revenue: 0, count: 0 }]))
  for (const { b, date } of completedIn(bookings, from, to)) {
    const d = days.get(date)!
    d.revenue += b.totalPrice
    d.count += 1
  }
  const list = [...days.values()]
  return { days: list, totalRevenue: list.reduce((s, d) => s + d.revenue, 0), totalCount: list.reduce((s, d) => s + d.count, 0) }
}

/** Số phút làm việc của 1 ngày (đã trừ giờ nghỉ, ngày nghỉ) */
export function workingMinutes(r: Resource, date: string, holidays: Holiday[]): number {
  const wd = r.workingHours.find((d) => d.weekday === weekdayOf(date))
  if (!wd || wd.isOff || holidays.some((h) => h.date === date && (h.resourceId === null || h.resourceId === r.id))) return 0
  return hhmmToMin(wd.end) - hhmmToMin(wd.start) - (wd.hasBreak ? hhmmToMin(wd.breakEnd) - hhmmToMin(wd.breakStart) : 0)
}

export function occupancyByResource(bookings: Booking[], resources: Resource[], holidays: Holiday[], from: string, to: string): OccupancyRow[] {
  const days = eachDay(from, to)
  const served = new Map<number, number>()
  for (const { b } of completedIn(bookings, from, to)) served.set(b.resourceId, (served.get(b.resourceId) ?? 0) + b.totalDurationMin)
  return resources
    .filter((r) => r.active || served.has(r.id))
    .map((r) => {
      const servedMin = served.get(r.id) ?? 0
      const workingMin = days.reduce((s, d) => s + workingMinutes(r, d, holidays), 0)
      return { resourceId: r.id, resourceName: r.name, servedMin, workingMin, rate: workingMin ? Math.min(1, servedMin / workingMin) : 0 }
    })
    .sort((a, b) => b.rate - a.rate)
}
