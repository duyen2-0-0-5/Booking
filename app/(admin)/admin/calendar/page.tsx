import type { Metadata } from 'next'
import { Suspense } from 'react'
import { CalendarScreen } from '@/components/admin/calendar/calendar-screen'
import { CalendarSkeleton } from '@/components/admin/calendar/calendar-skeleton'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { Skeleton } from '@/components/ui/states'
import { calendarPath, parseCalendarFilters } from '@/lib/calendar-filters'
import type { Booking, Holiday, Resource } from '@/lib/schemas'
import { serverGet } from '@/lib/server-api'

export const metadata: Metadata = { title: 'Lịch' }

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default function Page({ searchParams }: Props) {
  return (
    <>
      <PageHeader title="Lịch" description="Bấm vào đơn để xem chi tiết, kéo ngang để dời giờ. Giờ hiển thị theo giờ Việt Nam." />
      <Suspense fallback={<><Card className="mb-4 p-4"><Skeleton className="h-[156px]" /></Card><CalendarSkeleton /></>}>
        <CalendarData searchParams={searchParams} />
      </Suspense>
    </>
  )
}

/** Tải dữ liệu lần đầu ở server theo bộ lọc trên URL */
async function CalendarData({ searchParams }: Props) {
  const filters = parseCalendarFilters(await searchParams)
  const path = calendarPath(filters)
  const [bookings, resources, holidays] = await Promise.all([serverGet<Booking[]>(path), serverGet<Resource[]>('/resources'), serverGet<Holiday[]>('/holidays')])
  return <CalendarScreen filters={filters} path={path} initial={{ bookings, resources, holidays }} />
}
