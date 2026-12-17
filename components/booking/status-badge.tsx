import { Ban, CalendarCheck2, CheckCheck, Hourglass, TimerOff, UserX, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/badge'
import type { BookingStatus } from '@/lib/schemas'

export const STATUS_META: Record<BookingStatus, { label: string; tone: BadgeTone; icon: LucideIcon }> = {
  PENDING: { label: 'Chờ xác nhận', tone: 'amber', icon: Hourglass },
  CONFIRMED: { label: 'Đã xác nhận', tone: 'brand', icon: CalendarCheck2 },
  COMPLETED: { label: 'Hoàn thành', tone: 'green', icon: CheckCheck },
  CANCELLED: { label: 'Đã huỷ', tone: 'red', icon: Ban },
  NO_SHOW: { label: 'Không đến', tone: 'slate', icon: UserX },
  EXPIRED: { label: 'Hết hạn', tone: 'gray', icon: TimerOff },
}

export function StatusBadge({ status }: { status: BookingStatus }) {
  const { label, tone, icon: Icon } = STATUS_META[status]
  return <Badge tone={tone} icon={<Icon className="size-3" aria-hidden />}>{label}</Badge>
}
