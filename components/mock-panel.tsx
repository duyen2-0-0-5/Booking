'use client'

import { FlaskConical, RotateCcw, Timer, Turtle, X, Zap } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { API_BASE } from '@/lib/api-client'
import { cn } from '@/lib/cn'
import type { MockConfig } from '@/mock.config'
import { Switch } from './ui/switch'

type Opt<T> = { label: string; value: T }

function Segmented<T extends number>({ value, options, onChange, label }: { value: T; options: Opt<T>[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-flow-col gap-1 rounded-md bg-slate-100 p-1">
      {options.map((o) => (
        <button
          key={o.label}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('h-8 rounded-lg px-2 text-xs font-medium transition', value === o.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Bảng điều khiển Mock API (chỉ để phát triển/kiểm thử) */
export function MockPanel() {
  const [open, setOpen] = useState(false)
  const [cfg, setCfg] = useState<MockConfig | null>(null)

  useEffect(() => {
    if (!open) return
    fetch(`${API_BASE}/config`).then((r) => r.json()).then((j) => setCfg(j.data)).catch(() => {})
  }, [open])

  async function patch(p: Partial<MockConfig> & { reset?: boolean }) {
    try {
      const r = await fetch(`${API_BASE}/config`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
      const j = await r.json()
      setCfg(j.data)
      toast.success(p.reset ? 'Đã seed lại dữ liệu mock' : 'Đã cập nhật cấu hình mock')
    } catch {
      toast.error('Không cập nhật được cấu hình mock')
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end print:hidden">
      {open && cfg && (
        <div className="mb-3 w-72 animate-slide-up rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <p className="flex items-center gap-2 text-sm font-semibold"><FlaskConical className="size-4 text-brand-600" /> Mock settings</p>
            <button onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Đóng">
              <X className="size-4" />
            </button>
          </div>
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-slate-600"><Turtle className="size-4" /> Độ trễ 200–1500ms</span>
              <Switch checked={cfg.latency} onChange={(v) => patch({ latency: v })} label="Bật độ trễ" />
            </div>
            <div className="space-y-1.5">
              <span className="flex items-center gap-2 text-slate-600"><Zap className="size-4" /> Lỗi 500 ngẫu nhiên</span>
              <Segmented label="Tỷ lệ lỗi" value={cfg.errorRate} onChange={(v) => patch({ errorRate: v })}
                options={[{ label: '0%', value: 0 }, { label: '5%', value: 0.05 }, { label: '20%', value: 0.2 }, { label: '50%', value: 0.5 }]} />
            </div>
            <div className="space-y-1.5">
              <span className="flex items-center gap-2 text-slate-600"><Timer className="size-4" /> Hạn access token</span>
              <Segmented label="Hạn token" value={cfg.accessTokenTtlSec} onChange={(v) => patch({ accessTokenTtlSec: v })}
                options={[{ label: '10 giây', value: 10 }, { label: '1 phút', value: 60 }, { label: '15 phút', value: 900 }]} />
              <p className="text-xs text-slate-400">Áp dụng cho token cấp sau (lần refresh/đăng nhập tới).</p>
            </div>
            <button onClick={() => patch({ reset: true })} className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50">
              <RotateCcw className="size-3.5" /> Seed lại dữ liệu
            </button>
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Mở cấu hình Mock API"
        aria-expanded={open}
        className="grid size-11 place-items-center rounded-full bg-slate-900 text-white shadow-md transition hover:bg-slate-700"
      >
        <FlaskConical className="size-5" />
      </button>
    </div>
  )
}
