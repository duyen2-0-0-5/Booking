import { Check, Clock, HandHeart } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import type { ApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { formatDuration, formatVnd } from '@/lib/format'
import type { Service } from '@/lib/schemas'

type Props = {
  services: Service[] | undefined
  loading: boolean
  error: ApiError | null
  onRetry: () => void
  selected: number[]
  onToggle: (id: number) => void
}

export function StepServices({ services, loading, error, onRetry, selected, onToggle }: Props) {
  if (loading && !services) {
    return <div className="grid gap-3 sm:grid-cols-2">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}</div>
  }
  if (error && !services) return <Card><ErrorState error={error} onRetry={onRetry} /></Card>
  if (!services?.length) return <Card><EmptyState icon={HandHeart} title="Chưa có dịch vụ nào đang mở" /></Card>

  return (
    <fieldset>
      <legend className="sr-only">Chọn một hoặc nhiều dịch vụ</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {services.map((s) => {
          const checked = selected.includes(s.id)
          return (
            <label
              key={s.id}
              className={cn(
                'relative flex cursor-pointer gap-4 rounded-lg border bg-white p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500/20',
                checked ? 'border-brand-500' : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <input type="checkbox" className="sr-only" checked={checked} onChange={() => onToggle(s.id)} />
              <span className={cn('mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-2 transition', checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300')}>
                {checked && <Check className="size-4" strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{s.name}</span>
                <span className="mt-0.5 line-clamp-1 block text-sm text-slate-500">{s.description}</span>
                <span className="mt-2 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1 text-slate-500"><Clock className="size-3.5" />{formatDuration(s.durationMin)}</span>
                  <span className="font-bold text-brand-700">{formatVnd(s.price)}</span>
                </span>
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
