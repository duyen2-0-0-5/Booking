import { CalendarCheck, ShieldCheck, HandHeart } from 'lucide-react'
import { Logo } from '@/components/logo'

const POINTS = [
  { icon: CalendarCheck, text: 'Đặt lịch theo khung giờ trống, không lo trùng lịch' },
  { icon: ShieldCheck, text: 'Đăng nhập an toàn với cookie httpOnly' },
  { icon: HandHeart, text: '8 dịch vụ chăm sóc, 5 phòng và kỹ thuật viên' },
]

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-brand-700 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Logo light className="relative" />
        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight">Thư giãn đúng giờ, không phải chờ đợi.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-brand-50">
                <span className="grid size-10 place-items-center rounded-md bg-brand-600"><Icon className="size-5" /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-100">© Bloom Spa — Dự án thực tập Frontend</p>
      </section>
      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <Logo className="mb-8 lg:hidden" />
          {children}
        </div>
      </section>
    </div>
  )
}
