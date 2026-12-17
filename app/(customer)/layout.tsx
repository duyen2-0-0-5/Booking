import { redirect } from 'next/navigation'
import { CustomerHeader } from '@/components/customer/customer-header'
import { getCurrentUser } from '@/lib/session'

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login')
  return (
    <div className="min-h-dvh">
      <CustomerHeader user={user} />
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>
    </div>
  )
}
