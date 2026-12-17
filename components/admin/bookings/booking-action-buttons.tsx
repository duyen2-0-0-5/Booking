import { Ban, CalendarClock, Check, CheckCheck, UserX, type LucideIcon } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { allowedActions, canReschedule, type UserAction } from '@/lib/booking-state'
import { cn } from '@/lib/cn'
import type { Booking } from '@/lib/schemas'

const META: Record<UserAction, { label: string; icon: LucideIcon; variant: ButtonProps['variant']; className?: string }> = {
  CONFIRM: { label: 'Duyệt', icon: Check, variant: 'primary' },
  COMPLETE: { label: 'Hoàn thành', icon: CheckCheck, variant: 'primary' },
  NO_SHOW: { label: 'Không đến', icon: UserX, variant: 'outline' },
  CANCEL: { label: 'Huỷ', icon: Ban, variant: 'outline', className: 'text-rose-700 hover:bg-rose-50' },
}
const ORDER: UserAction[] = ['CONFIRM', 'COMPLETE', 'NO_SHOW', 'CANCEL']

type Props = { booking: Booking; busy: boolean; onAction: (b: Booking, a: UserAction) => void; onReschedule: (b: Booking) => void; size?: ButtonProps['size']; compact?: boolean }

/**
 * `compact` (dùng trong bảng): chỉ nút chính có chữ, các nút phụ thu về icon + tooltip.
 * Chỉ hiện nút hợp lệ theo trạng thái. Server vẫn kiểm tra lại và có thể trả 400.
 */
export function BookingActionButtons({ booking, busy, onAction, onReschedule, size = 'sm', compact }: Props) {
  const actions = allowedActions(booking.status)
  return (
    <>
      {ORDER.filter((a) => actions.includes(a)).map((a) => {
        const { label, icon: Icon, variant, className } = META[a]
        const iconOnly = compact && variant !== 'primary'
        return (
          <Button key={a} size={size} variant={variant} className={cn(className, iconOnly && 'w-11 px-0 sm:w-9')} title={iconOnly ? label : undefined} disabled={busy} aria-label={`${label} ${booking.code}`} onClick={() => onAction(booking, a)}>
            <Icon className="size-4" aria-hidden /> {!iconOnly && label}
          </Button>
        )
      })}
      {canReschedule(booking.status) && (
        <Button size={size} variant="outline" className={cn(compact && 'w-11 px-0 sm:w-9')} title={compact ? 'Dời lịch' : undefined} disabled={busy} aria-label={`Dời lịch ${booking.code}`} onClick={() => onReschedule(booking)}>
          <CalendarClock className="size-4" aria-hidden /> {!compact && 'Dời'}
        </Button>
      )}
    </>
  )
}
