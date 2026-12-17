import { AlertTriangle, CalendarCheck2, Clock, DoorOpen, RotateCw, Timer, UserRound } from 'lucide-react'
import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/field'
import { cn } from '@/lib/cn'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Resource, Service } from '@/lib/schemas'
import type { Slot } from '@/lib/slots'
import { formatVnDay, formatVnTime } from '@/lib/time'

type Props = {
  services: Service[]
  resource?: Resource
  date: string
  slot: Slot | null
  total: { durationMin: number; cleanupMin: number; price: number }
  note: string
  noteError?: string
  onNoteChange: (v: string) => void
  holdRemainingSec: number | null
  holding: boolean
  submitting: boolean
  /** Lần gửi trước lỗi mạng/500 => lần này gửi lại với CÙNG Idempotency-Key */
  retrying: boolean
  onSubmit: (e: FormEvent) => void
}

const mmss = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`

export function BookingSummary({ services, resource, date, slot, total, note, noteError, onNoteChange, holdRemainingSec, holding, submitting, retrying, onSubmit }: Props) {
  const ResIcon = resource?.type === 'ROOM' ? DoorOpen : UserRound
  return (
    <Card className="overflow-hidden lg:sticky lg:top-24">
      <form onSubmit={onSubmit} noValidate>
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold">Tóm tắt lịch hẹn</h2>
        </div>
        <div className="space-y-4 p-5 text-sm">
          <ul className="space-y-2">
            {services.map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-3">
                <span className="text-slate-700">{s.name} <span className="text-slate-500">· {s.durationMin}p</span></span>
                <span className="shrink-0 font-medium tabular-nums">{formatVnd(s.price)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-2 rounded-md bg-slate-50 p-3">
            <p className="flex items-center gap-2"><ResIcon className="size-4 text-slate-400" /> {resource?.name ?? '—'}</p>
            <p className="flex items-center gap-2"><CalendarCheck2 className="size-4 text-slate-400" /> {formatVnDay(date)}</p>
            <p className="flex items-center gap-2">
              <Clock className="size-4 text-slate-400" />
              {slot ? (
                <b className="text-brand-700">{formatVnTime(slot.start)} – {formatVnTime(slot.end)}</b>
              ) : (
                <span className="text-slate-500">Chưa chọn giờ</span>
              )}
            </p>
          </div>

          {slot && (holding || holdRemainingSec !== null) && (
            <div
              role="timer"
              aria-live="polite"
              className={cn(
                'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium',
                holding ? 'bg-slate-100 text-slate-500' : holdRemainingSec! <= 60 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700',
              )}
            >
              <span className="flex items-center gap-2"><Timer className={cn('size-4', holding && 'animate-pulse')} /> {holding ? 'Đang giữ chỗ...' : 'Đang giữ chỗ cho bạn'}</span>
              {!holding && <span className="font-mono tabular-nums">{mmss(holdRemainingSec!)}</span>}
            </div>
          )}

          <Field label="Ghi chú" htmlFor="bk-note" error={noteError}>
            <Textarea id="bk-note" rows={2} value={note} disabled={submitting || retrying} invalid={!!noteError} onChange={(e) => onNoteChange(e.target.value)} placeholder="VD: dị ứng tinh dầu sả" />
          </Field>

          <div className="flex items-end justify-between border-t border-slate-100 pt-4">
            <div>
              <p className="text-xs text-slate-500">Tổng thời gian</p>
              <p className="font-medium">{formatDuration(total.durationMin)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Tổng tiền</p>
              <p className="text-2xl font-bold text-brand-700 tabular-nums">{formatVnd(total.price)}</p>
            </div>
          </div>

          {retrying && (
            <p className="flex gap-2 rounded-md bg-amber-50 p-3 text-xs text-amber-800">
              <AlertTriangle className="size-4 shrink-0" />
              Lần gửi trước chưa nhận được phản hồi. Bấm thử lại an toàn: hệ thống dùng lại mã yêu cầu cũ nên không tạo đơn trùng.
            </p>
          )}
        </div>
        <div className="p-5 pt-0">
          <Button type="submit" size="lg" className="w-full" disabled={!slot || holding} loading={submitting}>
            {!submitting && (retrying ? <RotateCw className="size-4" /> : <CalendarCheck2 className="size-4" />)}
            {submitting ? 'Đang gửi...' : retrying ? 'Thử lại' : 'Xác nhận đặt lịch'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
