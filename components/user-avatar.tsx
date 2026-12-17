import { cn } from '@/lib/cn'

export function UserAvatar({ name, className }: { name: string; className?: string }) {
  const initials = name.split(' ').filter(Boolean).slice(-2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span className={cn('grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-semibold text-brand-700 ring-1 ring-brand-100', className)} aria-hidden>
      {initials}
    </span>
  )
}
