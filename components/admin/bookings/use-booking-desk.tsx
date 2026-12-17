'use client'

import { useCallback, useState, type ReactNode } from 'react'
import { BookingDrawer } from '@/components/booking/booking-drawer'
import { CancelModal } from '@/components/booking/cancel-modal'
import { RescheduleModal } from '@/components/booking/reschedule-modal'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import type { UserAction } from '@/lib/booking-state'
import type { Booking } from '@/lib/schemas'
import { formatVnDateTime } from '@/lib/time'
import { useBookingActions } from '@/lib/use-booking-actions'
import { BookingActionButtons } from './booking-action-buttons'

/**
 * Gom drawer chi tiết + các hộp thoại thao tác đơn của Admin/Staff vào một chỗ,
 * để mọi màn hình quản lý đơn dùng chung một hành vi.
 */
export function useBookingDesk(onUpdate: (b: Booking) => void) {
  const [viewing, setViewing] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [moving, setMoving] = useState<Booking | null>(null)
  const [noShow, setNoShow] = useState<Booking | null>(null)

  const update = useCallback(
    (b: Booking) => {
      onUpdate(b)
      setViewing((v) => (v?.id === b.id ? b : v))
    },
    [onUpdate],
  )
  const { transition, pending, handleError } = useBookingActions(update)

  function act(b: Booking, a: UserAction) {
    if (a === 'CANCEL') setCancelling(b)
    else if (a === 'NO_SHOW') setNoShow(b)
    else void transition(b, a, { optimistic: a === 'CONFIRM' })
  }

  const buttons = (b: Booking, size?: 'sm' | 'md', compact = false) => (
    <BookingActionButtons booking={b} busy={pending.has(b.id)} onAction={act} onReschedule={setMoving} size={size} compact={compact} />
  )

  const overlays: ReactNode = (
    <>
      <BookingDrawer booking={viewing} onClose={() => setViewing(null)} footer={viewing && ['PENDING', 'CONFIRMED'].includes(viewing.status) ? buttons(viewing, 'md') : undefined} />
      <CancelModal booking={cancelling} requireReason onClose={() => setCancelling(null)} onSubmit={(b, reason, onValidation) => transition(b, 'CANCEL', { reason, onValidation })} />
      <RescheduleModal booking={moving} onClose={() => setMoving(null)} onUpdate={update} handleError={handleError} />
      <ConfirmDialog
        open={!!noShow}
        title="Khách không đến?"
        message={noShow && <>Đánh dấu đơn <b>{noShow.code}</b> của {noShow.customerName} ({formatVnDateTime(noShow.startAt)}) là không đến. Không thể hoàn tác.</>}
        confirmText="Xác nhận"
        loading={!!noShow && pending.has(noShow.id)}
        onConfirm={async () => {
          if (noShow) await transition(noShow, 'NO_SHOW')
          setNoShow(null)
        }}
        onClose={() => setNoShow(null)}
      />
    </>
  )

  return { view: setViewing, viewing, buttons, overlays, pending, handleError, update }
}
