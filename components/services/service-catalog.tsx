import { CalendarPlus, Clock, DoorOpen, HandHeart, UserRound } from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/card'
import { ServerRetry } from '@/components/ui/server-retry'
import { EmptyState, Skeleton } from '@/components/ui/states'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Resource, Service } from '@/lib/schemas'
import { serverGet } from '@/lib/server-api'

export function ServiceListSkeleton() {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-[226px]" />)}</div>
}

export function ResourceListSkeleton() {
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-[74px]" />)}</div>
}

/** Server Component: danh sách chỉ để đọc nên không gửi JS của nó xuống trình duyệt */
export async function ServiceList() {
  const services = await serverGet<Service[]>('/services?active=true')
  if (!services) return <ServerRetry skeleton={<ServiceListSkeleton />} />
  if (!services.length) return <Card><EmptyState icon={HandHeart} title="Chưa có dịch vụ nào" /></Card>
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {services.map((s) => (
        <Card key={s.id} className="flex flex-col p-5 transition hover:border-brand-300">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
              <HandHeart className="size-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-semibold">{s.name}</h2>
              <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{s.description}</p>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="flex items-center gap-1.5 text-sm text-slate-500"><Clock className="size-4" />{formatDuration(s.durationMin)}</span>
            <span className="text-lg font-bold text-brand-700">{formatVnd(s.price)}</span>
          </div>
          <Link
            href={`/booking?services=${s.id}&step=2`}
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-md border border-brand-200 text-sm font-medium text-brand-700 transition hover:bg-brand-50"
          >
            <CalendarPlus className="size-4" /> Đặt dịch vụ này
          </Link>
        </Card>
      ))}
    </div>
  )
}

export async function ResourceList() {
  const resources = await serverGet<Resource[]>('/resources?active=true')
  if (!resources) return <ServerRetry skeleton={<ResourceListSkeleton />} />
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {resources.map((r) => {
        const Icon = r.type === 'ROOM' ? DoorOpen : UserRound
        return (
          <Card key={r.id} className="flex items-center gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600"><Icon className="size-5" aria-hidden /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{r.name}</p>
              <p className="truncate text-xs text-slate-500">{r.description}</p>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
