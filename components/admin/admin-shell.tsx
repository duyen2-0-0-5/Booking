'use client'

import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { cn } from '@/lib/cn'
import type { User } from '@/lib/schemas'
import { Logo } from '../logo'
import { LogoutButton } from '../logout-button'
import { UserAvatar } from '../user-avatar'
import { ADMIN_NAV } from './nav'

const ROLE_LABEL = { ADMIN: 'Quản trị viên', STAFF: 'Nhân viên', CUSTOMER: 'Khách hàng' } as const

function NavLinks({ user, onNavigate }: { user: User; onNavigate?: () => void }) {
  const pathname = usePathname()
  return (
    <nav className="flex flex-col gap-1" aria-label="Điều hướng quản trị">
      {ADMIN_NAV.filter((i) => i.roles.includes(user.role)).map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + '/')
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition',
              active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
            )}
          >
            <Icon className="size-[18px]" aria-hidden />
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

function UserBox({ user }: { user: User }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
      <UserAvatar name={user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{user.name}</p>
        <p className="truncate text-xs text-slate-500">{ROLE_LABEL[user.role]}</p>
      </div>
      <LogoutButton compact className="w-11 justify-center px-0" />
    </div>
  )
}

export function AdminShell({ user, children }: { user: User; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => setOpen(false), [pathname])

  return (
    <div className="min-h-dvh bg-slate-50 lg:pl-64">
      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
        <Logo href="/admin" className="mb-8 px-2 pt-1" />
        <div className="flex-1 overflow-y-auto">
          <NavLinks user={user} />
        </div>
        <UserBox user={user} />
      </aside>

      {/* Topbar mobile */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 lg:hidden">
        <Logo href="/admin" />
        <button onClick={() => setOpen(true)} aria-label="Mở menu" aria-expanded={open} className="grid size-11 place-items-center rounded-md text-slate-600 hover:bg-slate-100">
          <Menu className="size-6" />
        </button>
      </header>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] animate-slide-in-left flex-col bg-white p-4 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <Logo href="/admin" />
              <button onClick={() => setOpen(false)} aria-label="Đóng menu" className="grid size-11 place-items-center rounded-md text-slate-500 hover:bg-slate-100">
                <X className="size-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavLinks user={user} onNavigate={() => setOpen(false)} />
            </div>
            <UserBox user={user} />
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  )
}
