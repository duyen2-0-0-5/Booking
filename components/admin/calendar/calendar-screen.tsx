'use client'

import { CalendarDays, ChevronLeft, ChevronRight, FilterX, Radio, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import { STATUS_META } from '@/components/booking/status-badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/field'
import { parseCalendarFilters, type CalendarFilters } from '@/lib/calendar-filters'
import { cn } from '@/lib/cn'
import { useLiveMode } from '@/lib/live-updates'
import { BookingStatusSchema, type Booking, type Holiday, type Resource } from '@/lib/schemas'
import { addDays, formatVnDay } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { useUrlFilters } from '@/lib/use-url-filters'
import { BLOCK_TONE } from './booking-block'
import { TimelineBoard } from './timeline-board'

export type CalendarInitial = { bookings: Booking[] | null; resources: Resource[] | null; holidays: Holiday[] | null }

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn('inline-flex h-11 items-center gap-1.5 rounded-md border px-3 text-sm sm:h-9', active ? 'border-brand-600 bg-brand-50 font-medium text-brand-700' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}
    >
      {children}
    </button>
  )
}

function LiveIndicator() {
  const mode = useLiveMode()
  if (mode === 'off') return null
  const Icon = mode === 'sse' ? Radio : RefreshCw
  return (
    <span className="flex items-center gap-1.5 text-xs text-slate-500" data-live={mode}>
      <Icon className={cn('size-3.5', mode === 'sse' && 'text-emerald-600')} aria-hidden />
      {mode === 'sse' ? 'Cập nhật trực tiếp' : 'Cập nhật mỗi 15 giây'}
    </span>
  )
}

/**
 * `filters`, `path`, `initial` do Server Component tính từ searchParams.
 * Đổi bộ lọc => router.replace => server tải dữ liệu mới; trong lúc chờ giữ lịch cũ và làm mờ.
 */
export function CalendarScreen({ filters, path, initial }: { filters: CalendarFilters; path: string; initial: CalendarInitial }) {
  const { sp, set, pending } = useUrlFilters()
  const resources = useApi<Resource[]>('/resources', initial.resources)
  const holidays = useApi<Holiday[]>('/holidays', initial.holidays)
  // Giá trị hiện trên các ô lọc: lấy từ URL (đã cập nhật ngay khi bấm), thiếu `date` thì theo ngày server chọn
  const f = parseCalendarFilters({ date: sp.get('date') ?? filters.date, status: sp.get('status') ?? '', resources: sp.get('resources') ?? '' })

  const toggle = <T extends string | number>(key: string, values: T[], v: T) =>
    set({ [key]: (values.includes(v) ? values.filter((x) => x !== v) : [...values, v]).join(',') || null })
  const go = (d: string) => set({ date: d })

  return (
    <>
      <Card className="mb-4 space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="icon" aria-label="Ngày trước" onClick={() => go(addDays(f.date, -1))}><ChevronLeft className="size-4" /></Button>
          <Input type="date" aria-label="Ngày xem lịch" value={f.date} onChange={(e) => e.target.value && go(e.target.value)} className="w-40" />
          <Button variant="outline" size="icon" aria-label="Ngày sau" onClick={() => go(addDays(f.date, 1))}><ChevronRight className="size-4" /></Button>
          <Button variant="outline" onClick={() => set({ date: null })} disabled={!sp.has('date')}><CalendarDays className="size-4" aria-hidden /> Hôm nay</Button>
          <p className="ml-1 font-semibold capitalize">{formatVnDay(f.date)}</p>
          <div className="ml-auto"><LiveIndicator /></div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">
          {BookingStatusSchema.options.map((s) => {
            const { icon: Icon, label } = STATUS_META[s]
            return <Chip key={s} active={f.status.includes(s)} onClick={() => toggle('status', f.status, s)}><span className={cn('grid size-5 place-items-center rounded border', BLOCK_TONE[s])}><Icon className="size-3" aria-hidden /></span> {label}</Chip>
          })}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo phòng, nhân viên">
          {resources.data?.map((r) => <Chip key={r.id} active={f.resources.includes(r.id)} onClick={() => toggle('resources', f.resources, r.id)}>{r.name}</Chip>)}
          {(f.status.length > 0 || f.resources.length > 0) && (
            <Button variant="ghost" size="sm" className="h-11 sm:h-9" onClick={() => set({ status: null, resources: null })}><FilterX className="size-4" aria-hidden /> Bỏ lọc</Button>
          )}
        </div>
      </Card>
      <div className={cn('transition-opacity', pending && 'opacity-50')} aria-busy={pending}>
        {/* key: đổi bộ lọc là một màn hình lịch mới, không trộn dữ liệu của ngày cũ */}
        <TimelineBoard key={path} path={path} date={filters.date} initial={initial.bookings} resources={resources} holidays={holidays} only={filters.resources} />
      </div>
    </>
  )
}
