import type { Metadata } from 'next'
import { MyBookings } from '@/components/booking/my-bookings'

export const metadata: Metadata = { title: 'Lịch hẹn của tôi' }

export default function Page() {
  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Lịch hẹn của tôi</h1>
        <p className="mt-1 text-sm text-slate-500">Được huỷ hoặc dời lịch trước giờ hẹn ít nhất 2 tiếng. Giờ hiển thị theo giờ Việt Nam.</p>
      </div>
      <MyBookings />
    </>
  )
}
