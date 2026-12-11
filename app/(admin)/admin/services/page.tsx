import type { Metadata } from 'next'
import { ServicesManager } from '@/components/admin/services-manager'

export const metadata: Metadata = { title: 'Dịch vụ' }

export default function Page() {
  return <ServicesManager />
}
