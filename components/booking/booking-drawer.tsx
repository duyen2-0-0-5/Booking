'use client'

import { ArrowRight, Ban, CalendarCheck2, CalendarClock, CheckCheck, Plus, TimerOff, UserX, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Drawer } from '@/components/ui/drawer'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Booking, BookingLog } from '@/lib/schemas'
import { formatVnDateTime, formatVnDay, formatVnTime, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { STATUS_META, StatusBadge } from './status-badge'

const ACTION_META: Record<BookingLog['action'], { label: string; icon: LucideIcon }> = {
  CREATE: { label: 'Tạo đơn', icon: Plus },
  CONFIRM: { label: 'Duyệt đơn', icon: CalendarCheck2 },
  COMPLETE: { label: 'Hoàn thành', icon: CheckCheck },
  CANCEL: { label: 'Huỷ đơn', icon: Ban },
  NO_SHOW: { label: 'Khách không đến', icon: UserX },
  EXPIRE: { label: 'Tự huỷ do quá hạn', icon: TimerOff },
  RESCHEDULE: { label: 'Dời lịch', icon: CalendarClock },
}
const ROLE_LABEL = { ADMIN: 'Quản trị', STAFF: 'Nhân viên', CUSTOMER: 'Khách hàng', SYSTEM: 'Tự động' } as const

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  )
}

/** Chi tiết đơn + lịch sử thay đổi dạng timeline (giờ Việt Nam) */
export function BookingDrawer({ booking, onClose, footer }: { booking: Booking | null; onClose: () => void; footer?: ReactNode }) {
  return (
    <Drawer open={!!booking} onClose={onClose} title={booking ? `Đơn ${booking.code}` : ''} description={booking && <StatusBadge status={booking.status} />} footer={footer}>
      {booking && (
        <>
          <dl className="divide-y divide-slate-100 text-sm">
            <Row label="Khách hàng">{booking.customerName}</Row>
            <Row label="Thời gian">{formatVnTime(booking.startAt)} – {formatVnTime(booking.endAt)}<br />{formatVnDay(vnDateString(booking.startAt))}</Row>
            <Row label="Phòng / Nhân viên">{booking.resourceName}</Row>
            <Row label="Dịch vụ">{booking.services.map((s) => <span key={s.id} className="block">{s.name}</span>)}</Row>
            <Row label="Thời lượng">{formatDuration(booking.totalDurationMin)}</Row>
            <Row label="Tổng tiền"><span className="text-brand-700">{formatVnd(booking.totalPrice)}</span></Row>
            {booking.note && <Row label="Ghi chú">{booking.note}</Row>}
          </dl>
          <h3 className="mb-4 mt-6 font-semibold">Lịch sử</h3>
          {/* key theo version: đơn đổi thì tải lại log */}
          <Timeline key={`${booking.id}-${booking.version}`} bookingId={booking.id} />
        </>
      )}
    </Drawer>
  )
}

function Timeline({ bookingId }: { bookingId: number }) {
  const { data, error, loading, reload } = useApi<BookingLog[]>(`/bookings/${bookingId}/logs`)
  if (loading) return <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
  if (error) return <ErrorState compact error={error} onRetry={() => reload()} />
  return (
    <ol className="space-y-5 border-l border-slate-200 pl-6">
      {data?.map((l) => {
        const { label, icon: Icon } = ACTION_META[l.action]
        return (
          <li key={l.id} className="relative text-sm">
            <span className="absolute -left-[37px] grid size-6 place-items-center rounded-full border border-slate-200 bg-white text-brand-600"><Icon className="size-3.5" aria-hidden /></span>
            <p className="font-medium">{label}</p>
            {l.from && l.from !== l.to && (
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-600">{STATUS_META[l.from].label} <ArrowRight className="size-3.5 text-slate-400" aria-label="sang" /> {STATUS_META[l.to].label}</p>
            )}
            {l.oldStartAt && l.newStartAt && (
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-600">{formatVnDateTime(l.oldStartAt)} <ArrowRight className="size-3.5 text-slate-400" aria-label="sang" /> {formatVnDateTime(l.newStartAt)}</p>
            )}
            {l.reason && <p className="mt-0.5 text-slate-600">Lý do: {l.reason}</p>}
            <p className="mt-0.5 text-xs text-slate-500">{l.actorName} ({ROLE_LABEL[l.actorRole]}) · {formatVnDateTime(l.at)}</p>
          </li>
        )
      })}
    </ol>
  )
}
