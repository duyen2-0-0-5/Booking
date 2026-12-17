'use client'

import { FlaskConical, Hourglass, RotateCcw, Timer, Turtle, X, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { api, refreshSession } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { toastApiError } from '@/lib/notify'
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

type PanelConfig = MockConfig & { editable: boolean }

/** Nội dung bảng cấu hình Mock. Nằm ở file riêng để chỉ tải khi người dùng mở. */
export default function MockPanelBody({ onClose }: { onClose: () => void }) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [cfg, setCfg] = useState<PanelConfig | null>(null)

  useEffect(() => {
    api<PanelConfig>('/config', { auth: false })
      .then(setCfg)
      .catch((e) => {
        closeRef.current()
        toastApiError(e, 'Không đọc được cấu hình mock')
      })
  }, [])

  async function patch(p: Partial<MockConfig> & { reset?: boolean }) {
    // auth: false để panel không tự kích hoạt luồng đăng xuất / chuyển trang /403
    const send = () => api<PanelConfig>('/config', { method: 'PATCH', body: p, auth: false })
    try {
      const next = await send().catch(async (e) => {
        // Chỉ xảy ra ở production, nơi đổi cấu hình cần phiên ADMIN còn hạn
        if (!isApiError(e, 'AUTH_TOKEN_EXPIRED')) throw e
        await refreshSession()
        return send()
      })
      setCfg(next)
      toast.success(p.reset ? 'Đã seed lại dữ liệu mock' : 'Đã cập nhật cấu hình mock')
    } catch (e) {
      toastApiError(e, 'Không cập nhật được cấu hình mock')
    }
  }

  if (!cfg) return null
  return (
    <div className="mb-3 w-72 animate-slide-up rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
      <div className="mb-3 flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold"><FlaskConical className="size-4 text-brand-600" /> Mock settings</p>
        <button onClick={() => onClose()} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100" aria-label="Đóng">
          <X className="size-4" />
        </button>
      </div>
      {!cfg.editable && (
        <p className="mb-3 rounded-md bg-slate-100 p-2.5 text-xs text-slate-600">Bản production: chỉ tài khoản Admin được đổi cấu hình.</p>
      )}
      <fieldset disabled={!cfg.editable} className="space-y-4 text-sm disabled:opacity-60">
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
          <p className="text-xs text-slate-500">Áp dụng cho token cấp sau (lần refresh/đăng nhập tới).</p>
        </div>
        <div className="space-y-1.5">
          <span className="flex items-center gap-2 text-slate-600"><Hourglass className="size-4" /> Tự huỷ đơn chờ duyệt sau</span>
          <Segmented label="Thời gian tự huỷ" value={cfg.pendingTtlSec} onChange={(v) => patch({ pendingTtlSec: v })}
            options={[{ label: '1 phút', value: 60 }, { label: '5 phút', value: 300 }, { label: '15 phút', value: 900 }]} />
        </div>
        <button onClick={() => patch({ reset: true })} className="flex h-9 w-full items-center justify-center gap-2 rounded-md border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50">
          <RotateCcw className="size-3.5" /> Seed lại dữ liệu
        </button>
      </fieldset>
    </div>
  )
}
