'use client'

import { Clock, DoorOpen, HandHeart, UserRound } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Resource, Service } from '@/lib/schemas'
import { useApi } from '@/lib/use-api'

export function ServiceCatalog() {
  const services = useApi<Service[]>('/services?active=true')
  const resources = useApi<Resource[]>('/resources?active=true')

  return (
    <div className="space-y-10">
      <section aria-labelledby="svc-heading">
        <h2 id="svc-heading" className="sr-only">Danh sách dịch vụ</h2>
        {services.loading && !services.data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-36 rounded-lg" />)}
          </div>
        ) : services.error ? (
          <Card><ErrorState error={services.error} onRetry={() => services.reload()} /></Card>
        ) : !services.data?.length ? (
          <Card><EmptyState icon={HandHeart} title="Chưa có dịch vụ nào" /></Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.data.map((s) => (
              <Card key={s.id} className="flex flex-col p-5 transition hover:border-brand-300">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600">
                    <HandHeart className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-semibold">{s.name}</h3>
                    <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">{s.description}</p>
                  </div>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                  <span className="flex items-center gap-1.5 text-sm text-slate-500"><Clock className="size-4" />{formatDuration(s.durationMin)}</span>
                  <span className="text-lg font-bold text-brand-700">{formatVnd(s.price)}</span>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="res-heading">
        <h2 id="res-heading" className="mb-4 text-lg font-semibold">Phòng & kỹ thuật viên</h2>
        {resources.loading && !resources.data ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
          </div>
        ) : resources.error ? (
          <Card><ErrorState compact error={resources.error} onRetry={() => resources.reload()} /></Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {resources.data?.map((r) => {
              const Icon = r.type === 'ROOM' ? DoorOpen : UserRound
              return (
                <Card key={r.id} className="flex items-center gap-3 p-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600"><Icon className="size-5" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{r.name}</p>
                    <p className="truncate text-xs text-slate-500">{r.description}</p>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
