import type { Metadata } from 'next'
import { Suspense } from 'react'
import { ResourceList, ResourceListSkeleton, ServiceList, ServiceListSkeleton } from '@/components/services/service-catalog'

export const metadata: Metadata = { title: 'Dịch vụ' }

export default function ServicesPage() {
  return (
    <>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dịch vụ của chúng tôi</h1>
        <p className="mt-1 text-slate-500">Bảng giá niêm yết đã bao gồm VAT.</p>
      </div>
      <div className="space-y-10">
        <section aria-label="Danh sách dịch vụ">
          <Suspense fallback={<ServiceListSkeleton />}><ServiceList /></Suspense>
        </section>
        <section aria-labelledby="res-heading">
          <h2 id="res-heading" className="mb-4 text-lg font-semibold">Phòng & kỹ thuật viên</h2>
          <Suspense fallback={<ResourceListSkeleton />}><ResourceList /></Suspense>
        </section>
      </div>
    </>
  )
}
