import { CalendarSkeleton } from '@/components/admin/calendar/calendar-skeleton'
import { HeaderSkeleton } from '@/components/skeletons'
import { Skeleton } from '@/components/ui/states'

export default function Loading() {
  return <><HeaderSkeleton /><Skeleton className="mb-4 h-[188px]" /><CalendarSkeleton /></>
}
