import { AlertTriangle, Inbox, RotateCw, WifiOff, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { Button } from './button'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-slate-200/70', className)} aria-hidden />
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }: {
  icon?: LucideIcon
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-12 text-center', className)}>
      <div className="grid size-12 place-items-center rounded-lg bg-slate-100 text-slate-400">
        <Icon className="size-6" aria-hidden />
      </div>
      <div>
        <p className="font-semibold text-slate-800">{title}</p>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

/** Khu vực lỗi có nút "Thử lại" — lỗi chỉ ảnh hưởng khu vực này, không làm trắng cả trang */
export function ErrorState({ error, onRetry, className, compact }: {
  error: ApiError | Error | null
  onRetry?: () => void
  className?: string
  compact?: boolean
}) {
  const offline = (error as ApiError | null)?.code === 'NETWORK_ERROR'
  const Icon = offline ? WifiOff : AlertTriangle
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-3 text-center', compact ? 'p-4' : 'px-6 py-12', className)}>
      <div className="grid size-12 place-items-center rounded-lg bg-rose-50 text-rose-500">
        <Icon className="size-6" aria-hidden />
      </div>
      <div>
        <p className="font-semibold text-slate-800">{offline ? 'Mất kết nối' : 'Không tải được dữ liệu'}</p>
        <p className="mt-1 text-sm text-slate-500">{error?.message ?? 'Đã có lỗi xảy ra'}</p>
      </div>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCw className="size-4" aria-hidden /> Thử lại
        </Button>
      )}
    </div>
  )
}
