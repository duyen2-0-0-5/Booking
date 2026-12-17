import type { Metadata } from 'next'
import { TokenTest } from '@/components/admin/token-test'
import { PageHeader } from '@/components/ui/page-header'

export const metadata: Metadata = { title: 'Kiểm thử token' }

export default function Page() {
  return (
    <>
      <PageHeader title="Kiểm thử token" description="Trang này gọi 5 API cùng lúc để kiểm thử cơ chế refresh token." />
      <TokenTest />
    </>
  )
}
