import { describe, expect, it } from 'vitest'
import type { WorkingDay } from '@/lib/schemas'
import { computeSlots, overlaps, summarizeServices, type Interval } from '@/lib/slots'
import { formatVnTime, vnToUtc } from '@/lib/time'

const DATE = '2026-12-10' // Thứ năm
const at = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return vnToUtc(DATE, h * 60 + m).getTime()
}
const busy = (from: string, to: string): Interval => ({ start: at(from), end: at(to) })

const day: WorkingDay = {
  weekday: 4,
  isOff: false,
  start: '09:00',
  end: '18:00',
  hasBreak: true,
  breakStart: '12:00',
  breakEnd: '13:00',
}

/** "Bây giờ" là 0h sáng hôm trước => không slot nào bị PAST */
const NOW = at('00:00') - 86_400_000

function run(opts: Partial<Parameters<typeof computeSlots>[0]> = {}) {
  return computeSlots({ date: DATE, workingDay: day, busy: [], durationMin: 60, cleanupMin: 0, nowMs: NOW, ...opts })
}
const slotAt = (res: ReturnType<typeof run>, hhmm: string) => res.slots.find((s) => formatVnTime(s.start) === hhmm)

describe('overlaps', () => {
  it('2 đơn kề nhau 9:00–10:00 và 10:00–11:00 KHÔNG tính là trùng', () => {
    expect(overlaps(at('09:00'), at('10:00'), at('10:00'), at('11:00'))).toBe(false)
    expect(overlaps(at('10:00'), at('11:00'), at('09:00'), at('10:00'))).toBe(false)
  })
  it('chồng lấn 1 phút là trùng', () => {
    expect(overlaps(at('09:00'), at('10:01'), at('10:00'), at('11:00'))).toBe(true)
  })
  it('bao trọn là trùng', () => {
    expect(overlaps(at('09:00'), at('12:00'), at('10:00'), at('11:00'))).toBe(true)
  })
})

describe('computeSlots', () => {
  it('bước 15 phút, bắt đầu từ giờ mở cửa', () => {
    const r = run()
    expect(formatVnTime(r.slots[0].start)).toBe('09:00')
    expect(formatVnTime(r.slots[1].start)).toBe('09:15')
  })

  it('đơn sát giờ đóng cửa: 17:00 vừa đủ 60 phút, 17:15 không đủ', () => {
    const r = run()
    expect(slotAt(r, '17:00')?.available).toBe(true)
    expect(slotAt(r, '17:15')).toMatchObject({ available: false, reason: 'NOT_ENOUGH_TIME' })
    expect(slotAt(r, '17:45')).toMatchObject({ available: false, reason: 'NOT_ENOUGH_TIME' })
  })

  it('thời gian dọn dẹp cũng phải nằm trong giờ làm', () => {
    const r = run({ cleanupMin: 15 })
    expect(slotAt(r, '16:45')?.available).toBe(true)
    expect(slotAt(r, '17:00')).toMatchObject({ available: false, reason: 'NOT_ENOUGH_TIME' })
  })

  it('nghỉ trưa chen giữa: 11:00 vừa đủ, 11:15 chồng giờ nghỉ, slot trong giờ nghỉ bị bỏ', () => {
    const r = run()
    expect(slotAt(r, '11:00')?.available).toBe(true)
    expect(slotAt(r, '11:15')).toMatchObject({ available: false, reason: 'BREAK' })
    expect(slotAt(r, '12:00')).toBeUndefined()
    expect(slotAt(r, '12:45')).toBeUndefined()
    expect(slotAt(r, '13:00')?.available).toBe(true)
  })

  it('dịch vụ dài vắt qua nghỉ trưa thì không được xếp trước giờ nghỉ', () => {
    const r = run({ durationMin: 150 })
    expect(slotAt(r, '09:30')?.available).toBe(true) // 09:30–12:00
    expect(slotAt(r, '09:45')?.reason).toBe('BREAK')
  })

  it('2 đơn kề nhau: đã có 9:00–10:00 thì 10:00 vẫn trống, 9:15 bị trùng', () => {
    const r = run({ busy: [busy('09:00', '10:00')] })
    expect(slotAt(r, '09:00')?.reason).toBe('TAKEN')
    expect(slotAt(r, '09:15')?.reason).toBe('TAKEN')
    expect(slotAt(r, '10:00')?.available).toBe(true)
  })

  it('slot kết thúc đúng lúc đơn sau bắt đầu thì không trùng', () => {
    const r = run({ busy: [busy('11:00', '12:00')] })
    expect(slotAt(r, '10:00')?.available).toBe(true) // 10:00–11:00
    expect(slotAt(r, '10:15')?.reason).toBe('TAKEN')
  })

  it('khoảng chiếm chỗ đã gồm thời gian dọn dẹp của đơn cũ', () => {
    // đơn cũ 9:00–10:00 + dọn 15 phút => chiếm tới 10:15
    const r = run({ busy: [busy('09:00', '10:15')] })
    expect(slotAt(r, '10:00')?.reason).toBe('TAKEN')
    expect(slotAt(r, '10:15')?.available).toBe(true)
  })

  it('slot trong quá khứ bị khoá', () => {
    const r = run({ nowMs: at('10:05') })
    expect(slotAt(r, '10:00')?.reason).toBe('PAST')
    expect(slotAt(r, '10:15')?.available).toBe(true)
  })

  it('ngày nghỉ / nghỉ lễ / ngừng hoạt động thì đóng cửa', () => {
    expect(run({ workingDay: { ...day, isOff: true } })).toMatchObject({ closed: true, closedReason: 'DAY_OFF', slots: [] })
    expect(run({ holiday: { reason: 'Tết' } })).toMatchObject({ closed: true, closedReason: 'HOLIDAY', holidayReason: 'Tết' })
    expect(run({ active: false })).toMatchObject({ closed: true, closedReason: 'INACTIVE' })
  })

  it('không phụ thuộc múi giờ máy: slot đầu tiên luôn là 02:00Z (09:00 VN)', () => {
    expect(run().slots[0].start).toBe('2026-12-10T02:00:00.000Z')
  })
})

describe('summarizeServices', () => {
  it('cộng dồn thời lượng và giá, dọn dẹp lấy lớn nhất', () => {
    expect(
      summarizeServices([
        { durationMin: 30, cleanupMin: 10, price: 100_000 },
        { durationMin: 45, cleanupMin: 15, price: 200_000 },
      ]),
    ).toEqual({ durationMin: 75, cleanupMin: 15, price: 300_000 })
  })
})
