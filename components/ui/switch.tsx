'use client'

import { cn } from '@/lib/cn'

type Props = {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
  className?: string
}

export function Switch({ checked, onChange, label, disabled, className }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
        // vùng bấm 44px trên mobile
        'before:absolute before:-inset-2.5 before:content-[""]',
        checked ? 'bg-brand-600' : 'bg-slate-300',
        className,
      )}
    >
      <span className={cn('inline-block size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5.5' : 'translate-x-0.5')} />
    </button>
  )
}
