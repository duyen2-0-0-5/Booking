import type { Metadata } from 'next'
import { Suspense } from 'react'
import { BookingWizard } from '@/components/booking/booking-wizard'
import { WizardSkeleton } from '@/components/skeletons'
import type { Holiday, Resource, Service } from '@/lib/schemas'
import { serverGet } from '@/lib/server-api'

export const metadata: Metadata = { title: 'Đặt lịch' }

export default function BookingPage() {
  return (
    <>
      <div className="mb-5">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Đặt lịch hẹn</h1>
        <p className="mt-1 text-sm text-slate-500">Giờ hiển thị theo giờ Việt Nam (GMT+7).</p>
      </div>
      <Suspense fallback={<WizardSkeleton />}>
        <WizardWithData />
      </Suspense>
    </>
  )
}

async function WizardWithData() {
  const [services, resources, holidays] = await Promise.all([
    serverGet<Service[]>('/services?active=true'),
    serverGet<Resource[]>('/resources?active=true'),
    serverGet<Holiday[]>('/holidays'),
  ])
  return <BookingWizard initial={{ services, resources, holidays }} />
}
