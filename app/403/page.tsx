import { ArrowLeft, ShieldX } from 'lucide-react'
import Link from 'next/link'
import { homeForRole } from '@/lib/auth-token'
import { getCurrentUser } from '@/lib/session'

export const metadata = { title: 'Không có quyền truy cập' }

export default async function ForbiddenPage() {
  const user = await getCurrentUser()
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-lg bg-rose-50 text-rose-500">
          <ShieldX className="size-8" />
        </div>
        <p className="mt-6 text-sm font-semibold text-rose-600">Lỗi 403</p>
        <h1 className="mt-1 text-2xl font-bold">Bạn không có quyền truy cập trang này</h1>
        <p className="mt-2 text-slate-500">Tài khoản {user ? <b>{user.email}</b> : 'của bạn'} không đủ quyền. Hãy quay lại trang dành cho bạn.</p>
        <Link href={user ? homeForRole(user.role) : '/login'} className="mt-8 inline-flex h-11 items-center gap-2 rounded-md bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700">
          <ArrowLeft className="size-4" /> Về trang của tôi
        </Link>
      </div>
    </main>
  )
}
