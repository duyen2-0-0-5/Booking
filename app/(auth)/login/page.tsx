import type { Metadata } from 'next'
import { safeNextPath } from '@/lib/auth-token'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Đăng nhập' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams
  const next = safeNextPath(typeof sp.next === 'string' ? sp.next : null)
  const reason = typeof sp.reason === 'string' ? sp.reason : null
  return <LoginForm next={next} reason={reason} />
}
