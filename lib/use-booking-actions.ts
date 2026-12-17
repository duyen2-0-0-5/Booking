'use client'

import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from './api-client'
import { isApiError } from './api-types'
import { nextStatus, type UserAction } from './booking-state'
import { toastApiError } from './notify'
import { STATUS_META } from '@/components/booking/status-badge'
import { BookingStatusSchema, type Booking } from './schemas'

const DONE: Record<UserAction, string> = {
  CONFIRM: 'Đã duyệt đơn',
  COMPLETE: 'Đã hoàn thành đơn',
  CANCEL: 'Đã huỷ đơn',
  NO_SHOW: 'Đã đánh dấu khách không đến',
}

export type ActionResult = 'ok' | 'validation' | 'failed' | 'skipped'

/**
 * Chuyển trạng thái đơn + xử lý lỗi theo error.code.
 * Xung đột version: báo, tải lại đơn và DỪNG. Không tự gửi lại, vì người dùng chưa nhìn thấy
 * trạng thái mới nên không thể coi là họ vẫn muốn thao tác đó.
 *
 * @param onUpdate thay đơn trong danh sách / drawer đang hiển thị
 */
export function useBookingActions(onUpdate: (b: Booking) => void) {
  const inFlight = useRef(new Set<number>())
  const [pending, setPending] = useState<ReadonlySet<number>>(new Set())

  const refetch = useCallback(
    async (id: number) => {
      try {
        onUpdate(await api<Booking>(`/bookings/${id}`))
      } catch (e) {
        toastApiError(e, 'Không tải lại được đơn')
      }
    },
    [onUpdate],
  )

  /** Xử lý lỗi nghiệp vụ dùng chung cho chuyển trạng thái và dời lịch. Trả true nếu đã xử lý. */
  const handleError = useCallback(
    async (e: unknown, b: Booking): Promise<boolean> => {
      if (isApiError(e, 'BOOKING_VERSION_CONFLICT')) {
        // Nêu luôn trạng thái mới: danh sách đang lọc có thể đã bỏ đơn này ra khỏi màn hình
        const now = BookingStatusSchema.safeParse(e.details?.currentStatus)
        toast.warning('Đơn vừa được người khác cập nhật', { description: `${b.code} ${now.success ? `hiện ở trạng thái “${STATUS_META[now.data].label}”` : 'đã được tải lại'}. Kiểm tra lại trước khi thao tác tiếp.` })
      } else if (isApiError(e, 'BOOKING_INVALID_TRANSITION')) {
        toast.error('Thao tác không còn hợp lệ', { description: `${b.code} đã được tải lại.` })
      } else if (isApiError(e, 'BOOKING_POLICY_VIOLATION')) {
        toast.error('Đã quá hạn huỷ/dời lịch', { description: 'Chỉ được huỷ hoặc dời trước giờ hẹn ít nhất 2 tiếng.' })
      } else {
        return false
      }
      await refetch(b.id)
      return true
    },
    [refetch],
  )

  const transition = useCallback(
    async (b: Booking, action: UserAction, opts?: { reason?: string; optimistic?: boolean; onValidation?: (fields: Record<string, string>) => void }): Promise<ActionResult> => {
      if (inFlight.current.has(b.id)) return 'skipped'
      inFlight.current.add(b.id)
      setPending(new Set(inFlight.current))

      const to = nextStatus(b.status, action)
      if (opts?.optimistic && to) onUpdate({ ...b, status: to })
      try {
        onUpdate(await api<Booking>(`/bookings/${b.id}/transition`, { method: 'POST', body: { action, version: b.version, reason: opts?.reason } }))
        toast.success(DONE[action], { description: b.code })
        return 'ok'
      } catch (e) {
        if (opts?.optimistic) onUpdate(b) // rollback
        if (isApiError(e, 'VALIDATION_ERROR') && opts?.onValidation) {
          opts.onValidation(e.fieldErrors)
          return 'validation'
        }
        if (!(await handleError(e, b))) {
          toastApiError(e, 'Không cập nhật được đơn')
          if (opts?.optimistic) toast.info(`Đã hoàn tác trạng thái của ${b.code}`)
        }
        return 'failed'
      } finally {
        inFlight.current.delete(b.id)
        setPending(new Set(inFlight.current))
      }
    },
    [onUpdate, handleError],
  )

  return { transition, pending, handleError }
}
