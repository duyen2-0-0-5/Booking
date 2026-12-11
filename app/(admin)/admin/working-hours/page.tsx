import type { Metadata } from 'next'
import { WorkingHoursEditor } from '@/components/admin/working-hours-editor'

export const metadata: Metadata = { title: 'Giờ làm việc' }

export default async function Page({ searchParams }: { searchParams: Promise<{ resource?: string }> }) {
  const { resource } = await searchParams
  const id = Number(resource)
  return <WorkingHoursEditor initialResourceId={Number.isInteger(id) && id > 0 ? id : null} />
}
