'use client'

import { CheckCheck, Hourglass, Receipt, Wallet, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import { formatVnd } from '@/lib/format'
import { useLiveUpdates } from '@/lib/live-updates'
import type { Booking, OccupancyRow, Paginated, RevenueReport } from '@/lib/schemas'
import { addDays, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { useUrlFilters } from '@/lib/use-url-filters'
import { ChartCard } from './chart-card'
import { OccupancyChart, OccupancyTable } from './occupancy-chart'
import { RevenueChart, RevenueTable } from './revenue-chart'

const RANGES = [7, 14, 30] as const

function Stat({ icon: Icon, label, value, failed, href }: { icon: LucideIcon; label: string; value?: string; failed?: boolean; href?: string }) {
  const body = (
    <Card className={cn('h-full p-4', href && 'hover:bg-slate-50')}>
      <p className="flex items-center gap-2 text-sm text-slate-500"><Icon className="size-4 text-brand-600" aria-hidden /> {label}</p>
      {value !== undefined ? <p className="mt-2 text-lg font-semibold sm:text-2xl">{value}</p> : failed ? <p className="mt-2 text-2xl text-slate-400" title="Không tải được">—</p> : <Skeleton className="mt-3 h-7 w-28" />}
    </Card>
  )
  return href ? <Link href={href}>{body}</Link> : body
}

export function Dashboard() {
  const { sp, set } = useUrlFilters()
  const days = RANGES.find((r) => String(r) === sp.get('days')) ?? 30
  const today = vnDateString()
  const range = `from=${addDays(today, 1 - days)}&to=${today}`

  // Mỗi khối tự tải, tự có trạng thái loading / rỗng / lỗi riêng
  const revenue = useApi<RevenueReport>(`/reports/revenue?${range}`)
  const occupancy = useApi<OccupancyRow[]>(`/reports/occupancy?${range}`)
  const waiting = useApi<Paginated<Booking>>('/bookings?status=PENDING&pageSize=1')
  useLiveUpdates(() => {
    void revenue.reload({ silent: true })
    void occupancy.reload({ silent: true })
    void waiting.reload({ silent: true })
  })

  const r = revenue.data
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Khoảng thời gian" className="inline-flex rounded-md border border-slate-300 bg-white p-1">
        {RANGES.map((d) => (
          <button key={d} type="button" aria-pressed={d === days} onClick={() => set({ days: d === 30 ? null : String(d) })} className={cn('h-9 rounded px-3 text-sm', d === days ? 'bg-brand-600 font-medium text-white' : 'text-slate-600 hover:bg-slate-50')}>
            {d} ngày
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat icon={Wallet} label="Doanh thu" value={r && formatVnd(r.totalRevenue)} failed={!!revenue.error} />
        <Stat icon={CheckCheck} label="Đơn hoàn thành" value={r && String(r.totalCount)} failed={!!revenue.error} />
        <Stat icon={Receipt} label="Trung bình mỗi đơn" value={r && formatVnd(r.totalCount ? Math.round(r.totalRevenue / r.totalCount) : 0)} failed={!!revenue.error} />
        <Stat icon={Hourglass} label="Đơn chờ xác nhận" value={waiting.data && String(waiting.data.total)} failed={!!waiting.error} href="/admin/bookings?status=PENDING" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <ChartCard title="Doanh thu theo ngày" description={`${days} ngày gần nhất`} query={revenue} isEmpty={(d) => d.totalCount === 0} emptyText="Chưa có đơn hoàn thành trong khoảng này" chart={(d) => <RevenueChart days={d.days} />} table={(d) => <RevenueTable days={d.days} />} />
        <ChartCard title="Tỷ lệ lấp đầy" description="Giờ phục vụ / giờ làm việc" query={occupancy} isEmpty={(d) => d.every((x) => x.servedMin === 0)} emptyText="Chưa có giờ phục vụ nào trong khoảng này" chart={(d) => <OccupancyChart rows={d} />} table={(d) => <OccupancyTable rows={d} />} />
      </div>
    </div>
  )
}
