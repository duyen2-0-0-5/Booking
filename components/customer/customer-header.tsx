'use client'

import { Menu, ListChecks, X, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/cn'
import type { User } from '@/lib/schemas'
import { Logo } from '../logo'
import { LogoutButton } from '../logout-button'
import { UserAvatar } from '../user-avatar'

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/services', label: 'Dịch vụ', icon: ListChecks },
]

export function CustomerHeader({ user }: { user: User }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])

  const links = NAV.map((n) => {
    const active = pathname === n.href || pathname.startsWith(n.href + '/')
    const Icon = n.icon
    return (
      <Link
        key={n.href}
        href={n.href}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium transition',
          active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
        )}
      >
        <Icon className="size-4" aria-hidden />
        {n.label}
      </Link>
    )
  })

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo href="/services" />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">{links}</nav>
        <div className="hidden items-center gap-2 md:flex">
          <UserAvatar name={user.name} />
          <span className="max-w-40 truncate text-sm font-medium">{user.name}</span>
          <LogoutButton compact className="w-11 justify-center px-0" />
        </div>
        <button onClick={() => setOpen((o) => !o)} aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} className="grid size-11 place-items-center rounded-md text-slate-600 hover:bg-slate-100 md:hidden">
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {open && (
        <div className="animate-fade-in border-t border-slate-100 bg-white px-4 pb-4 pt-2 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Điều hướng chính">{links}</nav>
          <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
            <UserAvatar name={user.name} />
            <span className="flex-1 truncate text-sm font-medium">{user.name}</span>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  )
}
