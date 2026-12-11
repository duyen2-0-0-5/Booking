'use client'

import { CalendarOff, CheckCircle2, Info, KeyRound, RefreshCw, HandHeart, Users, XCircle, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/states'
import { api } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import type { Holiday, Resource, Service, User } from '@/lib/schemas'

type Stats = { services: number; activeServices: number; resources: number; activeResources: number; upcomingHolidays: number; activeSessions: number }

type CallResult = { name: string; ok: boolean; ms: number; code?: string }

const CALLS = [
  { name: 'GET /auth/me', path: '/auth/me' },
  { name: 'GET /stats', path: '/stats' },
  { name: 'GET /services', path: '/services' },
  { name: 'GET /resources', path: '/resources' },
  { name: 'GET /holidays', path: '/holidays' },
] as const

function Stat({ icon: Icon, label, value, sub, tone }: { icon: LucideIcon; label: string; value?: number; sub?: string; tone: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn('grid size-10 place-items-center rounded-md', tone)}><Icon className="size-5" /></span>
      </div>
      {value === undefined ? <Skeleton className="mt-3 h-8 w-16" /> : <p className="mt-2 text-3xl font-bold">{value}</p>}
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </Card>
  )
}

export function AdminOverview() {
  const [me, setMe] = useState<User>()
  const [stats, setStats] = useState<Stats>()
  const [results, setResults] = useState<CallResult[]>([])
  const [running, setRunning] = useState(false)

  /** Gọi 5 API song song. Nếu token hết hạn, cả 5 nhận 401 nhưng chỉ có 1 request refresh. */
  const fireAll = useCallback(async () => {
    setRunning(true)
    const settled = await Promise.all(
      CALLS.map(async (c) => {
        const t0 = performance.now()
        try {
          const data = await api<unknown>(c.path)
          if (c.path === '/auth/me') setMe(data as User)
          if (c.path === '/stats') setStats(data as Stats)
          return { name: c.name, ok: true, ms: performance.now() - t0 }
        } catch (e) {
          return { name: c.name, ok: false, ms: performance.now() - t0, code: isApiError(e) ? e.code : 'UNKNOWN' }
        }
      }),
    )
    setResults(settled)
    setRunning(false)
    const failed = settled.filter((r) => !r.ok).length
    if (failed) toast.error(`${failed}/5 request lỗi`, { description: 'Xem chi tiết ở bảng bên dưới.' })
  }, [])

  useEffect(() => {
    void fireAll()
  }, [fireAll])

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={HandHeart} label="Dịch vụ" value={stats?.services} sub={stats && `${stats.activeServices} đang hoạt động`} tone="bg-brand-50 text-brand-600" />
        <Stat icon={Users} label="Phòng & nhân viên" value={stats?.resources} sub={stats && `${stats.activeResources} đang hoạt động`} tone="bg-brand-50 text-brand-600" />
        <Stat icon={CalendarOff} label="Ngày nghỉ sắp tới" value={stats?.upcomingHolidays} tone="bg-brand-50 text-brand-600" />
        <Stat icon={KeyRound} label="Phiên đăng nhập" value={stats?.activeSessions} sub={me && `Bạn: ${me.email}`} tone="bg-brand-50 text-brand-600" />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold">Kiểm thử refresh token song song</h2>
            <p className="text-sm text-slate-500">Mở DevTools → Network, lọc <code className="rounded bg-slate-100 px-1">refresh</code>.</p>
          </div>
          <Button onClick={fireAll} loading={running} variant="outline">
            {!running && <RefreshCw className="size-4" />} Gọi lại 5 API cùng lúc
          </Button>
        </div>
        <ul className="divide-y divide-slate-100">
          {(results.length ? results : CALLS.map((c): CallResult => ({ name: c.name, ok: true, ms: -1 }))).map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
              <code className="truncate font-mono text-slate-700">{r.name}</code>
              {r.ms < 0 || running ? (
                <Skeleton className="h-5 w-20" />
              ) : r.ok ? (
                <span className="flex items-center gap-1.5 text-emerald-600"><CheckCircle2 className="size-4" /> {Math.round(r.ms)}ms</span>
              ) : (
                <span className="flex items-center gap-1.5 text-rose-600"><XCircle className="size-4" /> {r.code}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="flex gap-3 bg-slate-50 p-5 text-sm text-slate-600">
          <Info className="mt-0.5 size-4 shrink-0 text-brand-600" />
          <p>
            Cách test: mở <b>Mock settings</b> (nút tròn góc dưới phải) → đặt hạn token <b>10 giây</b> → bấm “Gọi lại” để nhận token mới →
            chờ hơn 10 giây rồi bấm lại. Tab Network chỉ có <b>1</b> request <code>/auth/refresh</code>, 5 request còn lại tự gửi lại.
          </p>
        </div>
      </Card>
    </div>
  )
}
