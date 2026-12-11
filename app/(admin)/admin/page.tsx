import type { Metadata } from 'next'
import { AdminOverview } from '@/components/admin/admin-overview'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Tổng quan' }

export default function AdminHome() {
  return (
    <>
      <PageHeader title="Tổng quan" description="Trang này gọi 5 API cùng lúc — dùng để kiểm thử cơ chế refresh token." />
      <AdminOverview />
    </>
  )
}
