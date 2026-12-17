import { CalendarCheck, CalendarPlus, CheckCircle2, Clock, Hourglass, UserRound } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Booking } from '@/lib/schemas'
import { formatVnDay, formatVnTime, vnDateString } from '@/lib/time'

export function BookingSuccess({ booking, onNew }: { booking: Booking; onNew: () => void }) {
  return (
    <Card className="mx-auto max-w-lg animate-slide-up overflow-hidden text-center">
      <div className="border-b border-slate-100 px-6 py-8">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <h2 className="mt-3 text-2xl font-bold">Đặt lịch thành công!</h2>
        <p className="mt-1 text-slate-500">Mã đơn <b className="font-mono">{booking.code}</b></p>
      </div>
      <div className="space-y-3 p-6 text-left text-sm">
        <div className="flex items-center justify-between"><span className="text-slate-500">Trạng thái</span><Badge tone="amber" icon={<Hourglass className="size-3" />}>Chờ xác nhận</Badge></div>
        <div className="flex items-center justify-between"><span className="text-slate-500">Thời gian</span><span className="flex items-center gap-1.5 font-medium"><Clock className="size-4 text-slate-400" />{formatVnTime(booking.startAt)}–{formatVnTime(booking.endAt)}, {formatVnDay(vnDateString(booking.startAt))}</span></div>
        <div className="flex items-center justify-between"><span className="text-slate-500">Nhân viên / Phòng</span><span className="flex items-center gap-1.5 font-medium"><UserRound className="size-4 text-slate-400" />{booking.resourceName}</span></div>
        <div className="flex items-start justify-between gap-4"><span className="text-slate-500">Dịch vụ</span><span className="text-right font-medium">{booking.services.map((s) => s.name).join(', ')}</span></div>
        <div className="flex items-center justify-between border-t border-slate-100 pt-3"><span className="text-slate-500">{formatDuration(booking.totalDurationMin)}</span><span className="text-xl font-bold text-brand-700">{formatVnd(booking.totalPrice)}</span></div>
        <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">Đơn sẽ được nhân viên xác nhận trong ít phút. Giờ hiển thị theo giờ Việt Nam.</p>
      </div>
      <div className="flex flex-col gap-2 border-t border-slate-100 p-4 sm:flex-row sm:justify-center">
        <Link href="/my-bookings" className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-medium text-white transition-colors hover:bg-brand-700">
          <CalendarCheck className="size-4" /> Xem lịch hẹn của tôi
        </Link>
        <Button variant="outline" onClick={onNew}><CalendarPlus className="size-4" /> Đặt lịch khác</Button>
      </div>
    </Card>
  )
}
