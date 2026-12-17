import { beforeEach, describe, expect, it } from 'vitest'
import { calendarPath, parseCalendarFilters } from '@/lib/calendar-filters'
import { busyIntervals } from '@/lib/mock/bookings'
import { expireOverdue } from '@/lib/mock/expire'
import { subscribeChanges } from '@/lib/mock/journal'
import { occupancyByResource, revenueByDay, workingMinutes } from '@/lib/mock/reports'
import { buildBooking, seedHolidays, seedResources, seedServices } from '@/lib/mock/seed'
import { getDb, resetDb } from '@/lib/mock/store'
import { DateRangeQuery, type BookingStatus } from '@/lib/schemas'
import { assignLanes, axisRange, bookingSpan, checkDrop, daySchedule } from '@/lib/timeline'
import { hhmmToMin, vnToUtc } from '@/lib/time'

const services = seedServices()
const resources = seedResources()
const lan = resources[2] // 09:00–18:00, nghỉ 12:00–13:30
const THU = '2026-12-10'
let seq = 0
const mk = (time: string, status: BookingStatus, opts: { date?: string; svc?: number; res?: number } = {}) =>
  buildBooking({
    id: ++seq,
    customer: { id: 3, name: 'Khách' },
    resource: resources.find((r) => r.id === (opts.res ?? 3))!,
    services: [services.find((s) => s.id === (opts.svc ?? 1))!],
    start: vnToUtc(opts.date ?? THU, hhmmToMin(time)),
    status,
  })

describe('đơn PENDING tự hết hạn', () => {
  beforeEach(() => resetDb())
  it('đúng hạn mới chuyển EXPIRED, tăng version, ghi log, báo SSE và nhả slot', () => {
    const db = getDb()
    const b = mk('09:00', 'PENDING')
    db.bookings = [b]
    let signals = 0
    const off = subscribeChanges(() => signals++)
    const created = Date.parse(b.createdAt)

    expireOverdue(created + db.config.pendingTtlSec * 1000 - 1)
    expect(b.status).toBe('PENDING')
    expect(busyIntervals(3)).toHaveLength(1)

    expireOverdue(created + db.config.pendingTtlSec * 1000)
    expect(b).toMatchObject({ status: 'EXPIRED', version: 2 })
    expect(db.bookingLogs.at(-1)).toMatchObject({ bookingId: b.id, action: 'EXPIRE', actorRole: 'SYSTEM', from: 'PENDING', to: 'EXPIRED' })
    expect(signals).toBe(1)
    expect(busyIntervals(3)).toHaveLength(0)
    off()
  })
  it('không đụng tới đơn đã duyệt', () => {
    const b = mk('09:00', 'CONFIRMED')
    getDb().bookings = [b]
    expireOverdue(Date.now() + 1e9)
    expect(b.status).toBe('CONFIRMED')
  })
})

describe('báo cáo', () => {
  it('doanh thu: chỉ COMPLETED, theo ngày VN, ngày trống = 0', () => {
    const list = [
      mk('09:00', 'COMPLETED'),
      mk('10:00', 'CONFIRMED'),
      mk('11:00', 'CANCELLED'),
      // 00:30 ngày 11 giờ VN vẫn là 17:30 UTC ngày 10
      mk('00:30', 'COMPLETED', { date: '2026-12-11' }),
    ]
    const r = revenueByDay(list, THU, '2026-12-12')
    expect(r.days.map((d) => [d.date, d.revenue, d.count])).toEqual([[THU, 120_000, 1], ['2026-12-11', 120_000, 1], ['2026-12-12', 0, 0]])
    expect(r.totalRevenue).toBe(240_000)
  })
  it('lấp đầy: trừ giờ nghỉ và ngày nghỉ', () => {
    expect(workingMinutes(lan, THU, [])).toBe(9 * 60 - 90)
    expect(workingMinutes(lan, THU, [{ id: 1, date: THU, resourceId: null, reason: 'x' }])).toBe(0)
    const row = occupancyByResource([mk('09:00', 'COMPLETED', { svc: 3 })], [lan], [], THU, THU)[0]
    expect(row).toMatchObject({ servedMin: 60, workingMin: 450 })
    expect(row.rate).toBeCloseTo(60 / 450)
  })
  it('giới hạn khoảng ngày', () => {
    expect(DateRangeQuery(31).safeParse({ from: '2026-12-01', to: '2026-12-31' }).success).toBe(true)
    expect(DateRangeQuery(31).safeParse({ from: '2026-12-01', to: '2027-01-01' }).success).toBe(false)
    expect(DateRangeQuery(31).safeParse({ from: '2026-12-02', to: '2026-12-01' }).success).toBe(false)
    expect(DateRangeQuery(31).safeParse({ from: '2026-02-31', to: '2026-03-01' }).success).toBe(false)
  })
})

describe('timeline', () => {
  it('đơn đã huỷ trùng giờ đơn mới thì xuống làn 2', () => {
    const dead = mk('09:00', 'EXPIRED')
    const live = mk('09:00', 'PENDING')
    const next = mk('09:40', 'CONFIRMED')
    const { lanes, count } = assignLanes([dead, live, next])
    expect([lanes.get(live.id), lanes.get(next.id), lanes.get(dead.id), count]).toEqual([0, 0, 1, 2])
  })
  it('trục giờ bao trọn đơn nằm ngoài giờ làm', () => {
    const s = daySchedule(lan, THU, seedHolidays())
    expect(axisRange([s], [])).toEqual({ start: 540, end: 1080 })
    expect(axisRange([s], [bookingSpan(mk('06:50', 'CONFIRMED'))])).toEqual({ start: 360, end: 1080 })
  })
  it('kiểm tra vị trí thả', () => {
    const b = mk('09:00', 'CONFIRMED') // 30' + 10' dọn
    const other = mk('10:00', 'CONFIRMED')
    const gone = mk('15:00', 'CANCELLED')
    const schedule = daySchedule(lan, THU, [])
    const at = (t: string, nowMin = -Infinity) => checkDrop({ booking: b, start: hhmmToMin(t), others: [b, other, gone], schedule, nowMin })
    expect(at('09:15').ok).toBe(true)
    expect(at('09:30')).toMatchObject({ ok: false, conflicts: [{ start: 600, end: 610 }] })
    expect(at('10:40').ok).toBe(true)
    expect(at('11:30')).toMatchObject({ ok: false, message: 'Trùng giờ nghỉ' })
    expect(at('15:00').ok).toBe(true)
    expect(at('17:30').ok).toBe(false)
    expect(at('14:00', 15 * 60)).toMatchObject({ ok: false, message: 'Giờ này đã qua' })
  })
  it('bộ lọc trên URL: bỏ giá trị sai', () => {
    const f = parseCalendarFilters({ date: THU, status: 'PENDING,SAI,CONFIRMED', resources: '3,abc,-1,1' })
    expect(f).toEqual({ date: THU, status: ['PENDING', 'CONFIRMED'], resources: [1, 3] })
    expect(calendarPath(f)).toBe('/bookings/calendar?from=2026-12-10&to=2026-12-10&status=PENDING%2CCONFIRMED&resourceIds=1%2C3')
    expect(parseCalendarFilters({ date: '2026-13-99' }).date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
