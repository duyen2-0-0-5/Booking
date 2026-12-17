'use client'

import { Ban, CalendarClock, CalendarPlus, CalendarX2, DoorOpen, History, Lock, Timer } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { BookingCardsSkeleton } from '@/components/skeletons'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState, ErrorState } from '@/components/ui/states'
import { canReschedule, policyRemainingMs } from '@/lib/booking-state'
import { cn } from '@/lib/cn'
import { formatVnd } from '@/lib/format'
import type { Booking, Paginated } from '@/lib/schemas'
import { useServerNow } from '@/lib/server-clock'
import { formatVnDay, formatVnTime, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { useBookingActions } from '@/lib/use-booking-actions'
import { useLiveUpdates } from '@/lib/live-updates'
import { BookingDrawer } from './booking-drawer'
import { CancelModal } from './cancel-modal'
import { RescheduleModal } from './reschedule-modal'
import { StatusBadge } from './status-badge'

const TABS = [
  { key: 'upcoming', label: 'Sắp tới' },
  { key: 'history', label: 'Lịch sử' },
] as const
const PAGE_SIZE = 6

function formatRemaining(ms: number): string {
  const sec = Math.ceil(ms / 1000)
  const d = Math.floor(sec / 86_400)
  const h = Math.floor((sec % 86_400) / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (d) return `${d} ngày ${h} giờ`
  if (h) return `${h} giờ ${m} phút`
  return `${m} phút ${String(sec % 60).padStart(2, '0')} giây`
}

export function MyBookings() {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('upcoming')
  const [page, setPage] = useState(1)
  const { data, error, loading, reload, setData } = useApi<Paginated<Booking>>(`/bookings?scope=${tab}&page=${page}&pageSize=${PAGE_SIZE}`)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [moving, setMoving] = useState<Booking | null>(null)
  const [viewing, setViewing] = useState<Booking | null>(null)
  const now = useServerNow()

  const update = useCallback(
    (b: Booking) => {
      setData((p) => (p ? { ...p, items: p.items.map((x) => (x.id === b.id ? b : x)) } : { items: [b], total: 1, page: 1, pageSize: PAGE_SIZE }))
      setViewing((v) => (v?.id === b.id ? b : v))
    },
    [setData],
  )
  const { transition, pending, handleError } = useBookingActions(update)
  useLiveUpdates(() => void reload({ silent: true }))

  // Vừa huỷ đơn cuối của trang cuối => lùi về trang còn đơn, thay vì báo "chưa có lịch hẹn"
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  const beyond = !!data && page > lastPage
  useEffect(() => {
    if (beyond && !loading) setPage(lastPage)
  }, [beyond, loading, lastPage])

  return (
    <>
      <div role="tablist" aria-label="Loại lịch hẹn" className="mb-5 flex gap-1 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => {
              setTab(t.key)
              setPage(1)
            }}
            className={cn('-mb-px h-11 border-b-2 px-4 text-sm font-medium transition', tab === t.key ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-800')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || beyond ? (
        <BookingCardsSkeleton />
      ) : error && !data ? (
        <Card><ErrorState error={error} onRetry={() => reload()} /></Card>
      ) : !data?.items.length ? (
        <Card>
          <EmptyState
            icon={CalendarX2}
            title={tab === 'upcoming' ? 'Bạn chưa có lịch hẹn sắp tới' : 'Chưa có lịch sử'}
            action={tab === 'upcoming' && <Link href="/booking" className="inline-flex h-11 items-center gap-2 rounded-md bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700"><CalendarPlus className="size-4" /> Đặt lịch ngay</Link>}
          />
        </Card>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2">
            {data.items.map((b) => {
              const open = canReschedule(b.status) && Date.parse(b.endAt) > now
              const remaining = policyRemainingMs(b.startAt, now)
              const locked = remaining <= 0
              const busy = pending.has(b.id)
              return (
                <li key={b.id}>
                  <Card className="flex h-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xl font-bold tabular-nums">{formatVnTime(b.startAt)} – {formatVnTime(b.endAt)}</p>
                        <p className="text-sm text-slate-500">{formatVnDay(vnDateString(b.startAt))}</p>
                      </div>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="mt-3 font-medium">{b.services.map((s) => s.name).join(', ')}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><DoorOpen className="size-4 shrink-0" /> {b.resourceName} · {b.code}</p>
                    {b.note && <p className="mt-2 text-sm text-slate-500">{b.note}</p>}
                    <p className="mt-3 font-semibold text-brand-700 tabular-nums">{formatVnd(b.totalPrice)}</p>

                    {open && (
                      <p className={cn('mt-3 flex items-center gap-1.5 text-sm', locked ? 'text-slate-500' : remaining < 3_600_000 ? 'font-medium text-amber-700' : 'text-slate-600')}>
                        {locked ? <Lock className="size-4 shrink-0" /> : <Timer className="size-4 shrink-0" />}
                        {locked ? 'Đã khoá huỷ/dời vì còn dưới 2 tiếng' : <span>Còn <b className="tabular-nums">{formatRemaining(remaining)}</b> để huỷ/dời</span>}
                      </p>
                    )}
                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                      {open && (
                        <>
                          <Button variant="outline" disabled={locked || busy} onClick={() => setMoving(b)}><CalendarClock className="size-4" /> Dời lịch</Button>
                          <Button variant="outline" className="text-rose-700 hover:bg-rose-50" disabled={locked || busy} onClick={() => setCancelling(b)}><Ban className="size-4" /> Huỷ</Button>
                        </>
                      )}
                      <Button variant="ghost" className="ml-auto" onClick={() => setViewing(b)}><History className="size-4" /> Chi tiết</Button>
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
          <div className="mt-5"><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} /></div>
        </>
      )}

      <CancelModal booking={cancelling} requireReason={false} onClose={() => setCancelling(null)} onSubmit={(b, reason, onValidation) => transition(b, 'CANCEL', { reason, onValidation })} />
      <RescheduleModal booking={moving} onClose={() => setMoving(null)} onUpdate={update} handleError={handleError} />
      <BookingDrawer booking={viewing} onClose={() => setViewing(null)} />
    </>
  )
}
