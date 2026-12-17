'use client'

import { CalendarSearch, FilterX, RefreshCw, Search } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { STATUS_META, StatusBadge } from '@/components/booking/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/field'
import { Pagination } from '@/components/ui/pagination'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { BOOKING_FILTER_KEYS, MAX_QUERY, parseBookingFilters, type BookingFilterKey } from '@/lib/booking-filters'
import { cn } from '@/lib/cn'
import { formatVnd } from '@/lib/format'
import { BookingStatusSchema, type Booking, type Paginated, type Resource } from '@/lib/schemas'
import { formatVnDay, formatVnTime, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { useLiveUpdates } from '@/lib/live-updates'
import { useUrlFilters } from '@/lib/use-url-filters'
import { useBookingDesk } from './use-booking-desk'

const PAGE_SIZE = 10

export function BookingsManager() {
  const { sp, set } = useUrlFilters()
  const filters = parseBookingFilters(sp)
  const { page } = filters
  const query = new URLSearchParams({ pageSize: String(PAGE_SIZE), page: String(page) })
  for (const k of BOOKING_FILTER_KEYS) if (filters[k]) query.set(k, filters[k])

  const { data, error, loading, reload, setData } = useApi<Paginated<Booking>>(`/bookings?${query}`)
  const resources = useApi<Resource[]>('/resources')
  useLiveUpdates(() => void reload({ silent: true }))

  const update = useCallback(
    (b: Booking) => setData((p) => ({ ...(p ?? { total: 1, page: 1, pageSize: PAGE_SIZE }), items: (p?.items ?? []).map((x) => (x.id === b.id ? b : x)) })),
    [setData],
  )
  const desk = useBookingDesk(update)

  // Ô tìm kiếm: chờ ngừng gõ 400ms mới đổi URL
  const urlQ = filters.q
  const [q, setQ] = useState(urlQ)
  useEffect(() => setQ(urlQ), [urlQ])
  useEffect(() => {
    if (q === urlQ) return
    const t = setTimeout(() => set({ q, page: null }), 400)
    return () => clearTimeout(t)
  }, [q, urlQ, set])

  // Trang không còn đơn nào (link cũ, đơn cuối trang vừa rời khỏi bộ lọc) => về trang cuối cùng còn đơn
  const lastPage = Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))
  const beyond = !!data && page > lastPage
  useEffect(() => {
    if (beyond && !loading) set({ page: lastPage > 1 ? String(lastPage) : null })
  }, [beyond, loading, lastPage, set])

  const filtered = BOOKING_FILTER_KEYS.some((k) => filters[k])
  const filter = (k: BookingFilterKey) => ({ value: filters[k], onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value, page: null }) })

  return (
    <>
      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1.2fr_1fr_1fr_auto] lg:items-end">
          <Field label="Tìm kiếm" htmlFor="f-q">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input id="f-q" maxLength={MAX_QUERY} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã đơn, tên khách" className="pl-10" />
            </div>
          </Field>
          <Field label="Trạng thái" htmlFor="f-status">
            <Select id="f-status" {...filter('status')}>
              <option value="">Tất cả</option>
              {BookingStatusSchema.options.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
            </Select>
          </Field>
          <Field label="Phòng / Nhân viên" htmlFor="f-res">
            <Select id="f-res" {...filter('resourceId')}>
              <option value="">Tất cả</option>
              {resources.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          </Field>
          <Field label="Từ ngày" htmlFor="f-from"><Input id="f-from" type="date" max={filters.to || undefined} {...filter('from')} /></Field>
          <Field label="Đến ngày" htmlFor="f-to"><Input id="f-to" type="date" min={filters.from || undefined} {...filter('to')} /></Field>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" aria-label="Tải lại" onClick={() => void reload()}><RefreshCw className={cn('size-4', loading && 'animate-spin')} /></Button>
            <Button variant="ghost" size="icon" aria-label="Xoá bộ lọc" disabled={!filtered} onClick={() => set(Object.fromEntries([...BOOKING_FILTER_KEYS, 'page'].map((k) => [k, null])))}><FilterX className="size-4" /></Button>
          </div>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {(loading && !data) || beyond ? (
          <div className="space-y-3 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : error && !loading ? (
          <ErrorState error={error} onRetry={() => reload()} />
        ) : !data?.items.length ? (
          <EmptyState icon={CalendarSearch} title={filtered ? 'Không có đơn khớp bộ lọc' : 'Chưa có đơn nào'} />
        ) : (
          <div className={cn('transition-opacity', loading && 'opacity-50')} aria-busy={loading}>
            <table className="hidden w-full text-sm xl:table">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  {['Đơn', 'Thời gian', 'Phòng / NV', 'Dịch vụ', 'Trạng thái'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
                  <th className="px-4 py-3 text-right font-medium">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <button type="button" onClick={() => desk.view(b)} className="font-medium text-brand-700 hover:underline">{b.code}</button>
                      <p className="text-xs text-slate-500">{b.customerName}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium tabular-nums">{formatVnTime(b.startAt)} – {formatVnTime(b.endAt)}</p>
                      <p className="text-xs text-slate-500">{formatVnDay(vnDateString(b.startAt))}</p>
                    </td>
                    <td className="px-4 py-3">{b.resourceName}</td>
                    <td className="max-w-52 px-4 py-3">
                      <p className="truncate">{b.services.map((s) => s.name).join(', ')}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{formatVnd(b.totalPrice)}</p>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-1.5">{desk.buttons(b, 'sm', true)}</div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="divide-y divide-slate-100 xl:hidden">
              {data.items.map((b) => (
                <li key={b.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <button type="button" onClick={() => desk.view(b)} className="min-w-0 text-left">
                      <span className="block font-medium text-brand-700">{b.code} · {b.customerName}</span>
                      <span className="block text-sm font-medium tabular-nums">{formatVnTime(b.startAt)} – {formatVnTime(b.endAt)}, {formatVnDay(vnDateString(b.startAt))}</span>
                      <span className="block truncate text-sm text-slate-500">{b.resourceName} · {b.services.map((s) => s.name).join(', ')}</span>
                    </button>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 empty:hidden">{desk.buttons(b, 'md')}</div>
                </li>
              ))}
            </ul>
            <div className="border-t border-slate-100 p-4">
              <Pagination page={data.page} pageSize={data.pageSize} total={data.total} disabled={loading} onChange={(p) => set({ page: p > 1 ? String(p) : null })} />
            </div>
          </div>
        )}
      </Card>
      {desk.overlays}
    </>
  )
}
