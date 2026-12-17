'use client'

import { useState, type KeyboardEvent } from 'react'
import { cn } from '@/lib/cn'
import { formatVnd, formatVndCompact } from '@/lib/format'
import type { RevenueReport } from '@/lib/schemas'
import { formatVnDay } from '@/lib/time'
import { DataTable } from './chart-card'

type Days = RevenueReport['days']

/** Mốc tròn cho trục tung: 1, 2 hoặc 5 × 10^n, khoảng 4 vạch */
export function niceTicks(max: number): number[] {
  if (max <= 0) return [0]
  const raw = max / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}

const dayMonth = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`

export function RevenueChart({ days }: { days: Days }) {
  const [active, setActive] = useState<number | null>(null)
  const ticks = niceTicks(Math.max(...days.map((d) => d.revenue)))
  const top = ticks[ticks.length - 1] || 1
  // Nhãn trục hoành: tối đa ~5 nhãn, luôn có ngày cuối
  const every = Math.max(1, Math.ceil(days.length / 5))
  const showLabel = (i: number) => (days.length - 1 - i) % every === 0

  function onKeyDown(e: KeyboardEvent) {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (e.key === 'Escape') setActive(null)
    if (!move) return
    e.preventDefault()
    setActive((i) => Math.max(0, Math.min(days.length - 1, i === null ? (move > 0 ? 0 : days.length - 1) : i + move)))
  }

  const tip = active !== null ? days[active] : undefined
  return (
    <div className="flex h-64 gap-2" onPointerLeave={() => setActive(null)}>
      <div className="relative mb-6 w-10 shrink-0 text-right text-xs text-slate-500 tabular-nums" aria-hidden>
        {ticks.map((t) => <span key={t} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: `${(t / top) * 100}%` }}>{formatVndCompact(t)}</span>)}
      </div>
      <div
        className="relative min-w-0 flex-1 rounded"
        tabIndex={0}
        role="group"
        aria-label="Biểu đồ cột doanh thu theo ngày. Dùng mũi tên trái, phải để xem từng ngày."
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
      >
        <div className="absolute inset-x-0 bottom-6 top-0">
          {ticks.map((t) => <div key={t} className={cn('absolute inset-x-0 h-px', t === 0 ? 'bg-slate-300' : 'bg-slate-100')} style={{ bottom: `${(t / top) * 100}%` }} />)}
          <div className="absolute inset-0 flex">
            {days.map((d, i) => (
              // Cả cột dọc là vùng rê chuột, lớn hơn phần tô màu
              <div key={d.date} data-day={d.date} className="relative flex h-full min-w-0 flex-1 items-end justify-center px-px" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
                <div className={cn('w-full max-w-6 rounded-t', active === i ? 'bg-brand-800' : 'bg-brand-600')} style={{ height: `${(d.revenue / top) * 100}%` }} />
              </div>
            ))}
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 flex h-5 text-xs text-slate-500 tabular-nums" aria-hidden>
          {days.map((d, i) => <span key={d.date} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">{showLabel(i) && <span className={cn(i === days.length - 1 && days.length > 14 && 'absolute right-0')}>{dayMonth(d.date)}</span>}</span>)}
        </div>
        {tip && active !== null && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 z-10 w-max rounded-md border border-slate-200 bg-white px-3 py-2 text-sm shadow-md"
            style={active < days.length / 2 ? { left: `${((active + 1) / days.length) * 100}%` } : { right: `${(1 - active / days.length) * 100}%` }}
          >
            <p className="font-semibold">{formatVnd(tip.revenue)}</p>
            <p className="text-xs text-slate-500">{formatVnDay(tip.date)} · {tip.count} đơn</p>
          </div>
        )}
      </div>
    </div>
  )
}

export function RevenueTable({ days }: { days: Days }) {
  return <DataTable head={['Ngày', 'Số đơn', 'Doanh thu']} rows={[...days].reverse().map((d) => [formatVnDay(d.date), d.count, formatVnd(d.revenue)])} />
}
