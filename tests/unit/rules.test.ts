import { describe, expect, it } from 'vitest'
import { canLandOn } from '@/lib/route-rules'
import { noSlotMessage, type Slot, type SlotReason } from '@/lib/slots'
import { HolidayInputSchema, WorkingHoursSchema } from '@/lib/schemas'
import { fold } from '@/lib/text'

const slot = (reason?: SlotReason): Slot => ({ start: '2026-12-10T02:00:00Z', end: '2026-12-10T02:30:00Z', available: !reason, reason })

describe('noSlotMessage', () => {
  it('có đơn khác chiếm chỗ: kín lịch', () => expect(noSlotMessage([slot('PAST'), slot('TAKEN')])).toContain('kín lịch'))
  it('chỉ còn giờ đã qua: hết giờ', () => expect(noSlotMessage([slot('PAST'), slot('NOT_ENOUGH_TIME')])).toContain('hết giờ'))
  it('dịch vụ quá dài: khuyên bớt dịch vụ', () => expect(noSlotMessage([slot('BREAK'), slot('NOT_ENOUGH_TIME')])).toContain('bớt dịch vụ'))
})

describe('canLandOn', () => {
  it('không đưa Khách về trang quản trị', () => expect(canLandOn('CUSTOMER', '/admin/services?x=1')).toBe(false))
  it('không đưa Staff về trang chỉ dành cho Admin', () => expect(canLandOn('STAFF', '/admin/services')).toBe(false))
  it('đúng role thì quay lại trang cũ', () => expect(canLandOn('CUSTOMER', '/services?q=1')).toBe(true))
  it('không quay lại /403 hay /login', () => expect([canLandOn('ADMIN', '/403'), canLandOn('ADMIN', '/login?x')]).toEqual([false, false]))
})

describe('schema và tìm kiếm', () => {
  const day = (weekday: number) => ({ weekday, isOff: false, start: '08:00', end: '18:00', hasBreak: false, breakStart: '12:00', breakEnd: '13:00' })
  it('từ chối ngày không có thật', () => {
    expect(HolidayInputSchema.safeParse({ date: '2027-02-31', resourceId: null, reason: 'Nghỉ' }).success).toBe(false)
    expect(HolidayInputSchema.safeParse({ date: '2027-02-28', resourceId: null, reason: 'Nghỉ' }).success).toBe(true)
  })
  it('giờ làm phải đủ 7 thứ khác nhau', () => {
    expect(WorkingHoursSchema.safeParse({ days: Array(7).fill(day(1)) }).success).toBe(false)
    expect(WorkingHoursSchema.safeParse({ days: [0, 1, 2, 3, 4, 5, 6].map(day) }).success).toBe(true)
  })
  it('bỏ dấu tiếng Việt', () => expect(fold('Đặng Nguyễn')).toBe('dang nguyen'))
})
