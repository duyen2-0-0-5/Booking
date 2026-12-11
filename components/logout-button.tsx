'use client'

import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api-client'
import { broadcastAuth } from '@/lib/auth-sync'
import { cn } from '@/lib/cn'

export function LogoutButton({ className, compact }: { className?: string; compact?: boolean }) {
  const [loading, setLoading] = useState(false)

  async function logout() {
    setLoading(true)
    try {
      await api('/auth/logout', { method: 'POST', auth: false })
    } catch {
      // vẫn đăng xuất phía client
    }
    broadcastAuth({ type: 'logout', reason: 'LOGOUT' })
    toast.success('Đã đăng xuất')
    window.location.assign('/login')
  }

  return (
    <button
      type="button"
      onClick={logout}
      disabled={loading}
      aria-label="Đăng xuất"
      className={cn(
        'inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50',
        className,
      )}
    >
      <LogOut className={cn('size-4', loading && 'animate-pulse')} aria-hidden />
      {!compact && <span>Đăng xuất</span>}
    </button>
  )
}
