/**
 * Thuật toán tính slot trống — hàm THUẦN (không đọc store, không đọc giờ hệ thống)
 * để viết unit test dễ dàng. Mock API và test đều dùng chung.
 */
import type { Holiday, WorkingDay } from './schemas'
import { hhmmToMin, vnToUtc } from './time'

export const SLOT_STEP_MIN = 15

export type SlotReason = 'TAKEN' | 'BREAK' | 'NOT_ENOUGH_TIME' | 'PAST'

export type Slot = {
  /** ISO UTC */
  start: string
  /** start + tổng thời lượng phục vụ */
  end: string
  available: boolean
  reason?: SlotReason
}

export type ClosedReason = 'DAY_OFF' | 'HOLIDAY' | 'INACTIVE'

export type DayAvailability = {
  date: string
  closed: boolean
  closedReason?: ClosedReason
  holidayReason?: string
  open?: string
  close?: string
  breakStart?: string
  breakEnd?: string
  durationMin: number
  cleanupMin: number
  slots: Slot[]
}

export type Interval = { start: number; end: number }

/** Hai khoảng [a, b) chồng lấn. 9:00–10:00 và 10:00–11:00 KHÔNG chồng lấn. */
export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && aEnd > bStart

/**
 * Gộp nhiều dịch vụ: thời lượng cộng dồn, thời gian dọn dẹp lấy lớn nhất
 * (dọn 1 lần sau khi xong toàn bộ dịch vụ).
 */
export function summarizeServices(services: { durationMin: number; cleanupMin: number; price: number }[]) {
  return {
    durationMin: services.reduce((s, x) => s + x.durationMin, 0),
    cleanupMin: services.reduce((m, x) => Math.max(m, x.cleanupMin), 0),
    price: services.reduce((s, x) => s + x.price, 0),
  }
}

export type ComputeSlotsInput = {
  date: string
  workingDay: WorkingDay | undefined
  holiday?: Pick<Holiday, 'reason'> | null
  active?: boolean
  /** Các khoảng đã bị chiếm (đơn + giữ chỗ), đã gồm thời gian dọn dẹp, đơn vị ms */
  busy: Interval[]
  durationMin: number
  cleanupMin: number
  nowMs: number
  stepMin?: number
}

export function computeSlots(input: ComputeSlotsInput): DayAvailability {
  const { date, workingDay: wd, durationMin, cleanupMin, nowMs, busy } = input
  const step = input.stepMin ?? SLOT_STEP_MIN
  const base = { date, durationMin, cleanupMin, slots: [] as Slot[] }

  if (input.active === false) return { ...base, closed: true, closedReason: 'INACTIVE' }
  if (input.holiday) return { ...base, closed: true, closedReason: 'HOLIDAY', holidayReason: input.holiday.reason }
  if (!wd || wd.isOff) return { ...base, closed: true, closedReason: 'DAY_OFF' }

  const open = hhmmToMin(wd.start)
  const close = hhmmToMin(wd.end)
  const brStart = wd.hasBreak ? hhmmToMin(wd.breakStart) : null
  const brEnd = wd.hasBreak ? hhmmToMin(wd.breakEnd) : null
  const block = durationMin + cleanupMin

  const slots: Slot[] = []
  for (let t = open; t < close; t += step) {
    const startMs = vnToUtc(date, t).getTime()
    const endMs = startMs + durationMin * 60_000
    const blockEndMs = startMs + block * 60_000

    let reason: SlotReason | undefined
    if (startMs < nowMs) reason = 'PAST'
    else if (t + block > close) reason = 'NOT_ENOUGH_TIME'
    else if (brStart !== null && brEnd !== null && overlaps(t, t + block, brStart, brEnd)) reason = 'BREAK'
    else if (busy.some((b) => overlaps(startMs, blockEndMs, b.start, b.end))) reason = 'TAKEN'

    // Slot nằm trọn trong giờ nghỉ thì bỏ hẳn cho gọn
    if (reason === 'BREAK' && brStart !== null && brEnd !== null && t >= brStart && t < brEnd) continue

    slots.push({ start: new Date(startMs).toISOString(), end: new Date(endMs).toISOString(), available: !reason, reason })
  }

  return {
    ...base,
    closed: false,
    open: wd.start,
    close: wd.end,
    breakStart: wd.hasBreak ? wd.breakStart : undefined,
    breakEnd: wd.hasBreak ? wd.breakEnd : undefined,
    slots,
  }
}

export const SLOT_REASON_LABEL: Record<SlotReason, string> = {
  TAKEN: 'Đã có người đặt',
  BREAK: 'Trùng giờ nghỉ',
  NOT_ENOUGH_TIME: 'Không đủ thời gian trước giờ đóng cửa',
  PAST: 'Đã qua',
}

/** Ngày không còn giờ nào chọn được: nói đúng lý do để người dùng biết phải đổi gì */
export function noSlotMessage(slots: Slot[]): string {
  const has = (r: SlotReason) => slots.some((s) => s.reason === r)
  if (has('TAKEN') || slots.some((s) => s.available)) return 'Ngày này đã kín lịch. Hãy chọn ngày hoặc nhân viên khác.'
  if (has('PAST')) return 'Đã hết giờ nhận khách trong ngày. Hãy chọn ngày khác.'
  return 'Tổng thời gian dịch vụ dài hơn khung giờ làm việc. Hãy bớt dịch vụ hoặc chọn nhân viên khác.'
}

export const CLOSED_REASON_LABEL: Record<ClosedReason, string> = {
  DAY_OFF: 'Không làm việc ngày này',
  HOLIDAY: 'Ngày nghỉ',
  INACTIVE: 'Tạm ngưng nhận khách',
}
