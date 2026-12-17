/**
 * State machine của đơn — hàm THUẦN, dùng chung cho mock (chặn) và FE (ẩn/hiện nút).
 *
 *   PENDING ──CONFIRM──> CONFIRMED ──COMPLETE──> COMPLETED
 *      │                     ├──────NO_SHOW───> NO_SHOW
 *      ├──CANCEL──> CANCELLED <──CANCEL──┘
 *      └──EXPIRE──> EXPIRED   (chỉ hệ thống)
 */
import type { BookingStatus } from './schemas'

export const USER_ACTIONS = ['CONFIRM', 'COMPLETE', 'CANCEL', 'NO_SHOW'] as const
export type UserAction = (typeof USER_ACTIONS)[number]
export type BookingAction = UserAction | 'EXPIRE'

const TRANSITIONS: Record<BookingAction, { from: BookingStatus[]; to: BookingStatus }> = {
  CONFIRM: { from: ['PENDING'], to: 'CONFIRMED' },
  COMPLETE: { from: ['CONFIRMED'], to: 'COMPLETED' },
  CANCEL: { from: ['PENDING', 'CONFIRMED'], to: 'CANCELLED' },
  NO_SHOW: { from: ['CONFIRMED'], to: 'NO_SHOW' },
  EXPIRE: { from: ['PENDING'], to: 'EXPIRED' },
}

/** Trạng thái mới, hoặc null nếu chuyển sai luồng */
export function nextStatus(from: BookingStatus, action: BookingAction): BookingStatus | null {
  const t = TRANSITIONS[action]
  return t.from.includes(from) ? t.to : null
}

/** Các nút hợp lệ cho Admin/Staff theo trạng thái hiện tại */
export const allowedActions = (status: BookingStatus): UserAction[] => USER_ACTIONS.filter((a) => nextStatus(status, a) !== null)

/** Chỉ đơn chưa kết thúc mới được dời */
export const canReschedule = (status: BookingStatus) => status === 'PENDING' || status === 'CONFIRMED'

/** Khách chỉ được huỷ/dời khi còn ít nhất 2 tiếng */
export const POLICY_MS = 2 * 60 * 60 * 1000

/** Số ms còn lại để khách huỷ/dời. <= 0 nghĩa là đã khoá. `nowMs` phải là GIỜ SERVER. */
export const policyRemainingMs = (startAt: string, nowMs: number) => Date.parse(startAt) - POLICY_MS - nowMs
