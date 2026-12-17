import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Dashboard } from '@/components/admin/dashboard/dashboard'
import { DashboardSkeleton } from '@/components/skeletons'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Tổng quan' }

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Tổng quan" description="Chỉ tính các đơn đã hoàn thành, theo ngày giờ Việt Nam." />
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  )
}
