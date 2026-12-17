'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Field, Textarea } from '@/components/ui/field'
import { Modal } from '@/components/ui/modal'
import type { ActionResult } from '@/lib/use-booking-actions'
import { CancelReasonSchema, type Booking } from '@/lib/schemas'
import { formatVnDateTime } from '@/lib/time'

const OptionalReasonSchema = z.object({ reason: z.string().trim().max(200, 'Lý do tối đa 200 ký tự') })

type Props = {
  booking: Booking | null
  /** Admin/Staff bắt buộc nhập lý do, khách thì không */
  requireReason: boolean
  onClose: () => void
  onSubmit: (b: Booking, reason: string, onValidation: (f: Record<string, string>) => void) => Promise<ActionResult>
}

export function CancelModal({ booking, ...rest }: Props) {
  // key: mỗi đơn là một form mới, không cần xoá ô nhập bằng effect
  return booking ? <Content key={booking.id} booking={booking} {...rest} /> : null
}

function Content({ booking, requireReason, onClose, onSubmit }: Props & { booking: Booking }) {
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<{ reason: string }>({
    resolver: zodResolver(requireReason ? CancelReasonSchema : OptionalReasonSchema),
    defaultValues: { reason: '' },
  })

  return (
    <Modal
      open
      onClose={onClose}
      locked={isSubmitting}
      size="sm"
      title={`Huỷ đơn ${booking.code}`}
      description={`${booking.customerName} · ${formatVnDateTime(booking.startAt)}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>Giữ lại</Button>
          <Button variant="danger" type="submit" form="cancel-form" loading={isSubmitting}>Huỷ đơn</Button>
        </>
      }
    >
      <form
        id="cancel-form"
        noValidate
        onSubmit={handleSubmit(async ({ reason }) => {
          const r = await onSubmit(booking, reason, (f) => setError('reason', { type: 'server', message: f.reason ?? 'Lý do không hợp lệ' }))
          // Xung đột / quá hạn: đơn đã được tải lại ở phía sau, đóng modal để người dùng thấy trạng thái mới
          if (r !== 'validation') onClose()
        })}
      >
        <Field label="Lý do huỷ" htmlFor="cancel-reason" error={errors.reason?.message} required={requireReason} hint={requireReason ? 'Được lưu vào lịch sử đơn.' : 'Không bắt buộc.'}>
          <Textarea id="cancel-reason" rows={3} invalid={!!errors.reason} placeholder="VD: Khách gọi báo bận" {...register('reason')} />
        </Field>
      </form>
    </Modal>
  )
}
