'use client'

import { CalendarCheck, CalendarPlus, ListChecks, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/cn'

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/booking', label: 'Đặt lịch', icon: CalendarPlus },
  { href: '/my-bookings', label: 'Lịch hẹn của tôi', icon: CalendarCheck },
  { href: '/services', label: 'Dịch vụ', icon: ListChecks },
]

/** Client vì cần biết đang ở trang nào */
export function CustomerNav({ className }: { className?: string }) {
  const pathname = usePathname()
  return (
    <nav className={className} aria-label="Điều hướng chính">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(href + '/')
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn('flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium transition', active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
