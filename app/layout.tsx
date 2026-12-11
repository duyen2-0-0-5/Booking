import type { Metadata, Viewport } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import { MockPanel } from '@/components/mock-panel'
import { Providers } from '@/components/providers'
import './globals.css'

const font = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-app',
  display: 'swap',
})

export const metadata: Metadata = {
  title: { default: 'Bloom Spa · Đặt lịch', template: '%s · Bloom Spa' },
  description: 'Hệ thống đặt lịch dịch vụ — bài thực tập Frontend',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#2563eb',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const showMock = process.env.NEXT_PUBLIC_SHOW_MOCK_PANEL !== 'false'
  return (
    <html lang="vi" className={font.variable}>
      <body className="min-h-dvh font-sans">
        <Providers>
          {children}
          {showMock && <MockPanel />}
        </Providers>
      </body>
    </html>
  )
}
