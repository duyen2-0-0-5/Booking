import { DoorOpen, UserRound, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import type { ApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import type { Resource } from '@/lib/schemas'

type Props = {
  resources: Resource[] | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
  selected: number | null
  onSelect: (id: number) => void
}

export function StepResource({ resources, loading, error, onRetry, selected, onSelect }: Props) {
  if (loading && !resources) {
    return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
  }
  if (error && !resources) return <Card><ErrorState error={error} onRetry={onRetry} /></Card>
  if (!resources?.length) return <Card><EmptyState icon={Users} title="Chưa có phòng / nhân viên nhận khách" /></Card>

  return (
    <div role="radiogroup" aria-label="Chọn nhân viên hoặc phòng" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {resources.map((r) => {
        const checked = r.id === selected
        const Icon = r.type === 'ROOM' ? DoorOpen : UserRound
        const mon = r.workingHours.find((d) => d.weekday === 1)
        return (
          <button
            key={r.id}
            type="button"
            role="radio"
            aria-checked={checked}
            onClick={() => onSelect(r.id)}
            className={cn(
              'flex items-center gap-4 rounded-lg border bg-white p-4 text-left transition',
              checked ? 'border-brand-500 ring-2 ring-brand-100' : 'border-slate-200 hover:border-slate-300',
            )}
          >
            <span className={cn('grid size-12 shrink-0 place-items-center rounded-full', checked ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600')}>
              <Icon className="size-6" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{r.name}</span>
              <span className="block truncate text-sm text-slate-500">{r.description}</span>
              {mon && !mon.isOff && <span className="mt-1 block text-xs text-slate-500">T2: {mon.start}–{mon.end}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
