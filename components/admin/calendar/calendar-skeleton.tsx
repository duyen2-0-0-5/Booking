import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/states'

/** Cùng hình dạng với lịch thật: cột tên + các hàng */
export function CalendarSkeleton() {
  return (
    <Card className="overflow-hidden" aria-busy="true" aria-label="Đang tải lịch">
      <div className="h-10 bg-slate-50" />
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex h-14 items-center gap-4 border-t border-slate-200 px-3">
          <Skeleton className="h-5 w-20 sm:w-36" />
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="hidden h-9 w-40 md:block" />
        </div>
      ))}
    </Card>
  )
}
