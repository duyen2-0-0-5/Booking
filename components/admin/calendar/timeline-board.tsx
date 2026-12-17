'use client'

import { Users } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useBookingDesk } from '@/components/admin/bookings/use-booking-desk'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { canReschedule } from '@/lib/booking-state'
import { cn } from '@/lib/cn'
import { useLiveUpdates } from '@/lib/live-updates'
import { BLOCKING_STATUSES, type Booking, type Holiday, type Resource } from '@/lib/schemas'
import { useServerNow } from '@/lib/server-clock'
import { SLOT_STEP_MIN } from '@/lib/slots'
import { assignLanes, axisRange, bookingSpan, checkDrop, daySchedule, type Span } from '@/lib/timeline'
import { minToHhmm, vnDateString, vnMinuteOfDay, vnToUtc } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { BookingBlock } from './booking-block'
import { CalendarSkeleton } from './calendar-skeleton'
import { useDragReschedule } from './use-drag-reschedule'

const HOUR_PX = 128
const LANE_PX = 48
const PAD_PX = 6
/** Cột tên phòng/nhân viên: giữ cố định khi cuộn ngang */
const LABEL = 'w-28 sm:w-44'
const LABEL_LEFT = 'left-28 sm:left-44'

type Api<T> = ReturnType<typeof useApi<T>>
type Props = {
  path: string
  date: string
  initial: Booking[] | null
  resources: Api<Resource[]>
  holidays: Api<Holiday[]>
  /** Chỉ hiện các phòng/nhân viên này. Rỗng = tất cả */
  only: number[]
}

export function TimelineBoard({ path, date, initial, resources, holidays, only }: Props) {
  const { data, error, reload, setData } = useApi<Booking[]>(path, initial)
  const refresh = useCallback(() => void reload({ silent: true }), [reload])
  useLiveUpdates(refresh)

  const update = useCallback(
    (b: Booking) => setData((list) => (list ?? []).map((x) => (x.id === b.id && b.version >= x.version ? b : x)).filter((x) => vnDateString(x.startAt) === date)),
    [setData, date],
  )
  const desk = useBookingDesk(update)
  const { moved, reschedule } = useDragReschedule({ onUpdate: update, handleError: desk.handleError, reload: refresh })
  const [drag, setDrag] = useState<{ id: number; start: number } | null>(null)

  const rows = useMemo(() => {
    const list = resources.data ?? []
    const shown = list.filter((r) => (only.length ? only.includes(r.id) : r.active || data?.some((b) => b.resourceId === r.id)))
    return shown.map((r) => ({ resource: r, schedule: daySchedule(r, date, holidays.data ?? []) }))
  }, [resources.data, holidays.data, data, date, only])
  const axis = useMemo(() => axisRange(rows.map((r) => r.schedule), (data ?? []).map(bookingSpan)), [rows, data])

  const failed = [{ error, data, reload }, resources, holidays].find((x) => x.error && !x.data)
  if (failed) return <Card><ErrorState error={failed.error} onRetry={() => failed.reload()} /></Card>
  if (!data || !resources.data || !holidays.data) return <CalendarSkeleton />
  if (!rows.length) return <Card><EmptyState icon={Users} title="Chưa có phòng hoặc nhân viên nào để hiển thị" /></Card>

  return (
    <>
      <Grid axis={axis} date={date}>
        {(nowMin) =>
          rows.map(({ resource, schedule }) => {
            const list = data.filter((b) => b.resourceId === resource.id)
            const { lanes, count } = assignLanes(list)
            const dragged = drag && list.find((b) => b.id === drag.id)
            const check = dragged ? checkDrop({ booking: dragged, start: drag.start, others: list, schedule, nowMin }) : null
            const len = axis.end - axis.start
            const pos = (s: Span) => ({ left: `${((s.start - axis.start) / len) * 100}%`, width: `${((s.end - s.start) / len) * 100}%` })

            const drop = (b: Booking) => {
              setDrag(null)
              if (!drag || !check || drag.start === bookingSpan(b).start) return
              if (!check.ok) return void toast.error('Không thể dời tới giờ này', { description: check.message })
              void reschedule(b, vnToUtc(date, drag.start).toISOString())
            }

            return (
              <div key={resource.id} className="flex border-t border-slate-200" data-resource={resource.id}>
                <div className={cn('sticky left-0 z-30 flex shrink-0 flex-col justify-center border-r border-slate-200 bg-white px-3 py-2', LABEL)}>
                  <p className="truncate text-sm font-medium" title={resource.name}>{resource.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{schedule.closed ? 'Nghỉ' : `${minToHhmm(schedule.open)}–${minToHhmm(schedule.close)}`}</p>
                </div>
                <div data-track className="relative min-w-0 flex-1" style={{ height: count * LANE_PX + PAD_PX * 2 - 4 }}>
                  {schedule.closed ? (
                    <div className="absolute inset-0 flex items-center bg-slate-100 px-4 text-sm text-slate-500">{schedule.closed}</div>
                  ) : (
                    <>
                      {schedule.open > axis.start && <div className="absolute inset-y-0 bg-slate-100" style={pos({ start: axis.start, end: schedule.open })} title="Ngoài giờ làm việc" />}
                      {schedule.close < axis.end && <div className="absolute inset-y-0 bg-slate-100" style={pos({ start: schedule.close, end: axis.end })} title="Ngoài giờ làm việc" />}
                      {schedule.breakSpan && <div className="hatched absolute inset-y-0" style={pos(schedule.breakSpan)} title="Giờ nghỉ" data-zone="break" />}
                    </>
                  )}
                  {list.map((b) => {
                    const span = bookingSpan(b)
                    const override = moved.get(b.id)
                    const start = drag?.id === b.id ? drag.start : override ? vnMinuteOfDay(override) : span.start
                    const top = PAD_PX + lanes.get(b.id)! * LANE_PX - 2
                    return (
                      <div key={b.id} className="contents">
                        {/* Thời gian dọn dẹp sau khi xong */}
                        {BLOCKING_STATUSES.includes(b.status) && span.blockedEnd > span.end && (
                          <div className="absolute h-11 rounded-r border border-l-0 border-dashed border-slate-300 bg-white/70" style={{ ...pos({ start: start + span.end - span.start, end: start + span.blockedEnd - span.start }), top }} title="Dọn dẹp" />
                        )}
                        <BookingBlock
                          booking={b}
                          style={{ ...pos({ start, end: start + span.end - span.start }), top }}
                          dragStart={drag?.id === b.id ? drag.start : null}
                          invalid={!!check && !check.ok}
                          busy={moved.has(b.id) || desk.pending.has(b.id)}
                          draggable={canReschedule(b.status)}
                          onOpen={() => desk.view(b)}
                          onDrag={(fraction) => {
                            const snapped = Math.round((span.start + fraction * len) / SLOT_STEP_MIN) * SLOT_STEP_MIN
                            setDrag({ id: b.id, start: Math.max(axis.start, Math.min(axis.end - (span.end - span.start), snapped)) })
                          }}
                          onDrop={() => drop(b)}
                          onCancelDrag={() => setDrag(null)}
                        />
                      </div>
                    )
                  })}
                  {/* Vùng bị chồng lấn khi đang kéo */}
                  {check?.conflicts.map((c, i) => <div key={i} data-conflict className="pointer-events-none absolute inset-y-0 z-20 border-x-2 border-rose-600 bg-rose-500/40" style={pos(c)} />)}
                  {check && !check.ok && (
                    <p role="status" className="pointer-events-none absolute bottom-full z-40 w-max max-w-64 rounded bg-slate-900 px-2 py-1 text-xs text-white" style={{ left: pos({ start: drag!.start, end: 0 }).left }}>{check.message}</p>
                  )}
                </div>
              </div>
            )
          })
        }
      </Grid>
      {desk.overlays}
    </>
  )
}

/** Khung giờ: hàng tiêu đề, đường kẻ giờ và vạch "bây giờ" (theo giờ server, tự chạy) */
function Grid({ axis, date, children }: { axis: Span; date: string; children: (nowMin: number) => ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null)
  const now = useServerNow(1000)
  // Server và trình duyệt render ở hai thời điểm khác nhau => chỉ vẽ vạch giờ sau khi đã hydrate
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const today = vnDateString(now)
  const isToday = mounted && date === today
  const minute = vnMinuteOfDay(now)
  const nowMin = date === today ? minute : date > today ? -Infinity : Infinity
  const len = axis.end - axis.start
  const hours = Array.from({ length: len / 60 }, (_, i) => axis.start / 60 + i)
  const visible = isToday && minute >= axis.start && minute <= axis.end
  const nowLeft = `${((minute - axis.start) / len) * 100}%`

  // Mở lịch hôm nay: cuộn sẵn tới khoảng giờ hiện tại
  useEffect(() => {
    const el = scroller.current
    if (!el || !visible) return
    el.scrollLeft = ((minute - axis.start) / len) * hours.length * HOUR_PX - HOUR_PX
    // chỉ chạy 1 lần khi vạch giờ xuất hiện
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible])

  return (
    <Card className="overflow-hidden">
      <div ref={scroller} className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={`Lịch ngày ${date}, cuộn ngang để xem các giờ khác`}>
        <div className="relative" style={{ minWidth: `calc(7rem + ${hours.length * HOUR_PX}px)` }}>
          <div className="flex h-10 bg-slate-50 text-xs text-slate-500">
            <div className={cn('sticky left-0 z-30 shrink-0 border-r border-slate-200 bg-slate-50', LABEL)} />
            <div className="relative flex-1">
              {hours.map((h, i) => <span key={h} className="absolute top-3 pl-1.5 tabular-nums" style={{ left: `${(i / hours.length) * 100}%` }}>{minToHhmm(h * 60)}</span>)}
            </div>
          </div>
          {children(nowMin)}
          <div className={cn('pointer-events-none absolute inset-y-0 right-0', LABEL_LEFT)} aria-hidden>
            {hours.map((h, i) => i > 0 && <div key={h} className="absolute inset-y-0 w-px bg-slate-200/70" style={{ left: `${(i / hours.length) * 100}%` }} />)}
            {visible && (
              <div data-now={minToHhmm(minute)} className="absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-rose-600" style={{ left: nowLeft }}>
                <span className="absolute left-1/2 top-2.5 -translate-x-1/2 rounded bg-rose-600 px-1.5 py-0.5 text-xs font-medium text-white tabular-nums">{minToHhmm(minute)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}
