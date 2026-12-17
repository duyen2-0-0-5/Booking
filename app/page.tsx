import { ArrowRight, CalendarCheck, Clock, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { Logo } from '@/components/logo'
import { homeForRole } from '@/lib/auth-token'
import { getCurrentUser } from '@/lib/session'

const FEATURES = [
  { icon: CalendarCheck, title: 'Chọn giờ trống', text: 'Xem khung giờ còn trống theo từng phòng, nhân viên.' },
  { icon: Clock, title: 'Giờ Việt Nam', text: 'Luôn hiển thị theo giờ Việt Nam dù bạn ở đâu.' },
  { icon: ShieldCheck, title: 'An toàn', text: 'Phiên đăng nhập bảo vệ bằng cookie httpOnly.' },
]

export default async function Home() {
  const user = await getCurrentUser()
  const cta = user ? { href: homeForRole(user.role), label: 'Vào trang của tôi' } : { href: '/login', label: 'Đăng nhập để đặt lịch' }
  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <Link href={cta.href} className="inline-flex h-11 items-center rounded-md px-4 text-sm font-medium text-brand-700 hover:bg-brand-50">
          {user ? user.name : 'Đăng nhập'}
        </Link>
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-12 sm:px-6 sm:pt-20">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
            Mở cửa 08:00 – 21:00 mỗi ngày
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Đặt lịch spa trong <span className="text-brand-600">30 giây</span>
          </h1>
          <p className="mt-4 text-lg text-slate-600">Chọn dịch vụ, chọn kỹ thuật viên và khung giờ phù hợp. Không gọi điện, không chờ đợi.</p>
          <Link href={cta.href} className="mt-8 inline-flex h-12 items-center gap-2 rounded-md bg-brand-600 px-6 font-medium text-white transition hover:bg-brand-700">
            {cta.label} <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-lg border border-slate-200 bg-white p-5">
              <span className="grid size-11 place-items-center rounded-md bg-brand-50 text-brand-600"><Icon className="size-5" /></span>
              <p className="mt-4 font-semibold">{title}</p>
              <p className="mt-1 text-sm text-slate-500">{text}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
