'use client'

import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { toastApiError } from '@/lib/notify'
import type { Booking } from '@/lib/schemas'
import { formatVnTime } from '@/lib/time'

type Options = {
  onUpdate: (b: Booking) => void
  handleError: (e: unknown, b: Booking) => Promise<boolean>
  reload: () => void
}

/**
 * Dời lịch kiểu optimistic. Giờ mới nằm ở `moved` (đè lên dữ liệu) thay vì sửa thẳng danh sách:
 * lịch có tự cập nhật giữa chừng thì khối cũng không nhảy, và khi lỗi chỉ cần bỏ phần đè là khối về chỗ cũ.
 */
export function useDragReschedule({ onUpdate, handleError, reload }: Options) {
  const [moved, setMoved] = useState<ReadonlyMap<number, string>>(new Map())
  const inFlight = useRef(new Set<number>())

  const reschedule = useCallback(
    async (b: Booking, startAt: string, isUndo = false) => {
      if (inFlight.current.has(b.id)) return
      inFlight.current.add(b.id)
      setMoved((m) => new Map(m).set(b.id, startAt))
      try {
        const updated = await api<Booking>(`/bookings/${b.id}/reschedule`, { method: 'POST', body: { startAt, version: b.version } })
        onUpdate(updated)
        toast.success(isUndo ? 'Đã trả về giờ cũ' : 'Đã dời lịch', {
          description: `${b.code}: ${formatVnTime(b.startAt)} sang ${formatVnTime(updated.startAt)}`,
          action: isUndo ? undefined : { label: 'Hoàn tác', onClick: () => void reschedule(updated, b.startAt, true) },
        })
      } catch (e) {
        if (isApiError(e, 'BOOKING_SLOT_TAKEN')) {
          toast.error(`Khung ${formatVnTime(startAt)} vừa có người đặt`, { description: `${b.code} được trả về ${formatVnTime(b.startAt)}.` })
          reload()
        } else if (isApiError(e, 'VALIDATION_ERROR')) {
          toast.error(e.fieldErrors.startAt ?? 'Giờ mới không hợp lệ', { description: `${b.code} được trả về ${formatVnTime(b.startAt)}.` })
        } else if (!(await handleError(e, b))) {
          toastApiError(e, 'Không dời được lịch')
        }
      } finally {
        inFlight.current.delete(b.id)
        setMoved((m) => {
          const next = new Map(m)
          next.delete(b.id)
          return next
        })
      }
    },
    [onUpdate, handleError, reload],
  )

  return { moved, reschedule }
}
