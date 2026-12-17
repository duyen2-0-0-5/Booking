'use client'

import { CalendarDays } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { cn } from '@/lib/cn'
import type { Holiday, Resource } from '@/lib/schemas'
import { addDays, vnDateString, weekdayOf } from '@/lib/time'

const SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const DAYS = 14
export const MAX_DAYS_AHEAD = 60

type Props = { value: string; onChange: (d: string) => void; resource?: Resource; holidays?: Holiday[] }

export function DateStrip({ value, onChange, resource, holidays = [] }: Props) {
  const today = vnDateString()
  const days = Array.from({ length: DAYS }, (_, i) => addDays(today, i))
  const activeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' })
  }, [value])

  const closedInfo = (d: string) => {
    const h = holidays.find((x) => x.date === d && (x.resourceId === null || x.resourceId === resource?.id))
    if (h) return h.reason
    const wd = resource?.workingHours.find((x) => x.weekday === weekdayOf(d))
    if (wd?.isOff) return 'Không làm việc'
    return null
  }

  return (
    <div className="flex items-stretch gap-2">
      <div className="-mx-1 flex flex-1 snap-x gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]" role="radiogroup" aria-label="Chọn ngày">
        {days.map((d) => {
          const active = d === value
          const closed = closedInfo(d)
          return (
            <button
              key={d}
              ref={active ? activeRef : undefined}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`${SHORT[weekdayOf(d)]} ${d.slice(8)}/${d.slice(5, 7)}${closed ? `, ${closed}` : ''}`}
              title={closed ?? undefined}
              onClick={() => onChange(d)}
              className={cn(
                'flex h-16 w-14 shrink-0 snap-start flex-col items-center justify-center rounded-lg border text-sm transition',
                active ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white hover:border-brand-300',
                closed && !active && 'border-dashed bg-slate-50 text-slate-500',
              )}
            >
              <span className={cn('text-xs font-medium', active ? 'text-white' : 'text-slate-500')}>{d === today ? 'Nay' : SHORT[weekdayOf(d)]}</span>
              <span className="text-lg font-bold leading-tight">{d.slice(8)}</span>
              {closed && <span className={cn('size-1 rounded-full', active ? 'bg-white' : 'bg-slate-400')} aria-hidden />}
            </button>
          )
        })}
      </div>
      <label className="relative flex h-16 w-14 shrink-0 cursor-pointer flex-col items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-brand-300 hover:text-brand-700">
        <CalendarDays className="size-5" />
        <span className="text-[11px] font-medium">Khác</span>
        <input
          type="date"
          aria-label="Chọn ngày khác"
          min={today}
          max={addDays(today, MAX_DAYS_AHEAD)}
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  )
}
