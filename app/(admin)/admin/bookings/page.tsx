import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BookingsManager } from '@/components/admin/bookings/bookings-manager'
import { FiltersSkeleton, TableSkeleton } from '@/components/skeletons'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Quản lý đơn' }

export default function Page() {
  return (
    <>
      <PageHeader title="Quản lý đơn" description="Duyệt, hoàn thành, huỷ hoặc dời lịch. Giờ hiển thị theo giờ Việt Nam." />
      <Suspense fallback={<><FiltersSkeleton /><TableSkeleton /></>}>
        <BookingsManager />
      </Suspense>
    </>
  )
}
