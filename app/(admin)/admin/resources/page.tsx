import type { Metadata } from 'next'
import { ResourcesManager } from '@/components/admin/resources-manager'

export const metadata: Metadata = { title: 'Phòng & Nhân viên' }

export default function Page() {
  return <ResourcesManager />
}
