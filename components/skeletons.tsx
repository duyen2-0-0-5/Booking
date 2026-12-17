/** Khung chờ đúng hình dạng nội dung thật, dùng chung cho loading.tsx và Suspense */
import { Card } from './ui/card'
import { Skeleton } from './ui/states'

const times = (n: number) => Array.from({ length: n }, (_, i) => i)

export function HeaderSkeleton({ action }: { action?: boolean }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4" aria-busy="true" aria-label="Đang tải">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-5 w-64 max-w-full" />
      </div>
      {action && <Skeleton className="h-11 w-32" />}
    </div>
  )
}

export function WizardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Đang tải danh sách dịch vụ">
      <div className="mb-6 flex items-center gap-4">
        {times(3).map((i) => <Skeleton key={i} className="h-11 flex-1" />)}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{times(7).map((i) => <Skeleton key={i} className="h-[110px]" />)}</div>
    </div>
  )
}

export function BookingCardsSkeleton() {
  return <div className="grid gap-4 md:grid-cols-2" aria-busy="true">{times(4).map((i) => <Skeleton key={i} className="h-[290px]" />)}</div>
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <Card className="overflow-hidden" aria-busy="true">
      <div className="h-11 bg-slate-50" />
      {times(rows).map((i) => (
        <div key={i} className="flex h-16 items-center gap-4 border-t border-slate-100 px-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 flex-1" />
          <Skeleton className="hidden h-5 w-32 sm:block" />
          <Skeleton className="h-9 w-20" />
        </div>
      ))}
    </Card>
  )
}

export function CardGridSkeleton() {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">{times(5).map((i) => <Skeleton key={i} className="h-44" />)}</div>
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Đang tải số liệu">
      <Skeleton className="h-[46px] w-56" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">{times(4).map((i) => <Skeleton key={i} className="h-[94px]" />)}</div>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Skeleton className="h-[372px]" />
        <Skeleton className="h-[372px]" />
      </div>
    </div>
  )
}

export function FiltersSkeleton() {
  return <Skeleton className="mb-4 h-[106px]" />
}
