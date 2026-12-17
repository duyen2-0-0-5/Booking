import { Check } from 'lucide-react'
import { cn } from '@/lib/cn'

const STEPS = ['Dịch vụ', 'Nhân viên / Phòng', 'Ngày & giờ']

export function Stepper({ step, onJump, maxReachable }: { step: number; maxReachable: number; onJump: (s: 1 | 2 | 3) => void }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-4" aria-label="Các bước đặt lịch">
      {STEPS.map((label, i) => {
        const n = (i + 1) as 1 | 2 | 3
        const done = n < step
        const current = n === step
        const reachable = n <= maxReachable
        return (
          <li key={label} className="flex flex-1 items-center gap-2 sm:gap-4">
            <button
              type="button"
              disabled={!reachable || current}
              onClick={() => onJump(n)}
              aria-label={`Bước ${n}: ${label}`}
              aria-current={current ? 'step' : undefined}
              className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md text-left sm:justify-start disabled:cursor-default"
            >
              <span
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold transition',
                  done && 'bg-brand-100 text-brand-700',
                  current && 'bg-brand-600 text-white ring-2 ring-brand-100',
                  !done && !current && 'bg-slate-200 text-slate-500',
                )}
              >
                {done ? <Check className="size-4" /> : n}
              </span>
              <span className={cn('hidden text-sm font-medium sm:inline', current ? 'text-slate-900' : 'text-slate-500')}>{label}</span>
            </button>
            {i < STEPS.length - 1 && <span className={cn('h-0.5 flex-1 rounded-full', done ? 'bg-brand-300' : 'bg-slate-200')} aria-hidden />}
          </li>
        )
      })}
    </ol>
  )
}
