'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, type ReactNode } from 'react'
import { toast, Toaster } from 'sonner'
import { onAuthMessage } from '@/lib/auth-sync'

/** Toast toàn cục + lắng nghe sự kiện đăng nhập/đăng xuất từ các tab khác */
export function Providers({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(
    () =>
      onAuthMessage((m) => {
        if (m.type === 'logout') {
          if (pathname === '/login' || pathname === '/') {
            router.refresh()
            return
          }
          toast.info('Bạn đã đăng xuất ở một tab khác')
          const qs = new URLSearchParams({ next: window.location.pathname + window.location.search })
          window.location.assign(`/login?${qs}`)
        }
        if (m.type === 'login') {
          if (pathname === '/login') window.location.assign('/login')
          else router.refresh()
        }
      }),
    [pathname, router],
  )

  return (
    <>
      {children}
      <Toaster position="top-right" richColors closeButton duration={4000} toastOptions={{ className: 'font-sans' }} />
    </>
  )
}
