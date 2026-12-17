import { describe, expect, it } from 'vitest'
import { allowedActions, nextStatus, policyRemainingMs } from '@/lib/booking-state'
import { applyTransition, assertPolicy, assertVersion } from '@/lib/mock/bookings'
import { SYSTEM_ACTOR } from '@/lib/mock/journal'
import { getDb } from '@/lib/mock/store'
import { BookingStatusSchema } from '@/lib/schemas'

describe('state machine', () => {
  it('đúng luồng', () => {
    expect(nextStatus('PENDING', 'CONFIRM')).toBe('CONFIRMED')
    expect(nextStatus('CONFIRMED', 'COMPLETE')).toBe('COMPLETED')
    expect(nextStatus('CONFIRMED', 'NO_SHOW')).toBe('NO_SHOW')
    expect(nextStatus('PENDING', 'CANCEL')).toBe('CANCELLED')
    expect(nextStatus('PENDING', 'EXPIRE')).toBe('EXPIRED')
  })
  it('sai luồng trả null', () => {
    expect(nextStatus('PENDING', 'COMPLETE')).toBeNull()
    expect(nextStatus('CONFIRMED', 'EXPIRE')).toBeNull()
    expect(nextStatus('CONFIRMED', 'CONFIRM')).toBeNull()
  })
  it('4 trạng thái cuối không còn thao tác nào', () => {
    const final = BookingStatusSchema.options.filter((s) => !allowedActions(s).length)
    expect(final).toEqual(['COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'])
  })
})

describe('luật của mock', () => {
  const booking = () => structuredClone(getDb().bookings.find((b) => b.status === 'PENDING')!)

  it('version tăng sau mỗi lần đổi, version cũ bị 409, log được ghi', () => {
    const b = booking()
    const v = b.version
    const logs = getDb().bookingLogs.length
    applyTransition(b, 'CONFIRM', SYSTEM_ACTOR)
    expect(b).toMatchObject({ status: 'CONFIRMED', version: v + 1 })
    expect(getDb().bookingLogs.length).toBe(logs + 1)
    expect(getDb().bookingLogs.at(-1)).toMatchObject({ bookingId: b.id, from: 'PENDING', to: 'CONFIRMED' })
    expect(() => assertVersion(b, v)).toThrow(expect.objectContaining({ status: 409, code: 'BOOKING_VERSION_CONFLICT' }))
  })
  it('chuyển sai luồng => 400', () => {
    expect(() => applyTransition(booking(), 'COMPLETE', SYSTEM_ACTOR)).toThrow(expect.objectContaining({ status: 400, code: 'BOOKING_INVALID_TRANSITION' }))
  })
  it('khách dưới 2 tiếng => 403, Admin thì được', () => {
    const b = { ...booking(), startAt: new Date(Date.now() + 119 * 60_000).toISOString() }
    expect(() => assertPolicy(b, { role: 'CUSTOMER' })).toThrow(expect.objectContaining({ status: 403 }))
    expect(() => assertPolicy(b, { role: 'ADMIN' })).not.toThrow()
    expect(policyRemainingMs(b.startAt, Date.now())).toBeLessThan(0)
  })
})

describe('seed', () => {
  it('không có 2 đơn chồng nhau trên cùng phòng/nhân viên', () => {
    const list = getDb().bookings
    const clash = list.filter((a) => list.some((b) => a.id < b.id && a.resourceId === b.resourceId && a.startAt < b.blockedUntil && a.blockedUntil > b.startAt))
    expect(clash.map((c) => c.code)).toEqual([])
    expect(list.length).toBeGreaterThanOrEqual(40)
  })
})
