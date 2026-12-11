import type { Metadata } from 'next'
import { HolidaysManager } from '@/components/admin/holidays-manager'

export const metadata: Metadata = { title: 'Ngày nghỉ' }

export default function Page() {
  return <HolidaysManager />
}
