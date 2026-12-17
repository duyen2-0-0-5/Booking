'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { AlertTriangle, Eye, EyeOff, Lock, LogIn, Mail, ShieldCheck, UserCog, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/field'
import { api } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { broadcastAuth } from '@/lib/auth-sync'
import { homeForRole } from '@/lib/auth-token'
import { applyFieldErrors, toastApiError } from '@/lib/notify'
import { canLandOn } from '@/lib/route-rules'
import { LoginInputSchema, type LoginInput, type User } from '@/lib/schemas'

const DEMO = [
  { email: 'admin@demo.vn', label: 'Admin', icon: ShieldCheck },
  { email: 'staff@demo.vn', label: 'Staff', icon: UserCog },
  { email: 'customer@demo.vn', label: 'Customer', icon: UserRound },
]

const REASONS: Record<string, string> = {
  AUTH_TOKEN_REUSED: 'Phát hiện refresh token bị dùng lại. Phiên đăng nhập đã bị thu hồi để bảo vệ tài khoản.',
  AUTH_SESSION_REVOKED: 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.',
  AUTH_UNAUTHENTICATED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
}

export function LoginForm({ next, reason }: { next: string | null; reason: string | null }) {
  const [showPw, setShowPw] = useState(false)
  const [retryAt, setRetryAt] = useState<number | null>(null)
  const [now, setNow] = useState(() => Date.now())
  /** Sai email/mật khẩu: hiện 1 banner phía trên + tô đỏ ô mật khẩu, không lặp lại chữ dưới ô */
  const [credentialError, setCredentialError] = useState<string | null>(null)

  const { register, handleSubmit, setValue, setError, setFocus, formState: { errors, isSubmitting } } = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
    defaultValues: { email: '', password: '' },
  })

  // Đếm ngược khi bị 429 RATE_LIMITED
  useEffect(() => {
    if (!retryAt) return
    const t = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= retryAt) setRetryAt(null)
    }, 500)
    return () => clearInterval(t)
  }, [retryAt])
  const waitSec = retryAt ? Math.max(0, Math.ceil((retryAt - now) / 1000)) : 0

  async function onSubmit(values: LoginInput) {
    setCredentialError(null)
    try {
      const { user } = await api<{ user: User }>('/auth/login', { method: 'POST', body: values, auth: false })
      broadcastAuth({ type: 'login', userId: user.id })
      toast.success(`Xin chào, ${user.name}!`)
      // Điều hướng cứng để layout server đọc cookie mới
      window.location.assign(next && canLandOn(user.role, next) ? next : homeForRole(user.role))
    } catch (e) {
      if (isApiError(e, 'AUTH_INVALID_CREDENTIALS')) {
        setCredentialError(e.message)
        setFocus('password')
        return
      }
      if (isApiError(e, 'RATE_LIMITED')) {
        setRetryAt(Date.now() + Number(e.details?.retryAfterSec ?? 60) * 1000)
        setNow(Date.now())
      }
      if (!applyFieldErrors(e, setError)) toastApiError(e, 'Đăng nhập thất bại')
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Đăng nhập</h1>
      <p className="mt-1 text-sm text-slate-500">Chào mừng bạn quay lại. Mật khẩu demo: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">123456</code></p>

      {reason && REASONS[reason] && (
        <div role="alert" className="mt-6 flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {REASONS[reason]}
        </div>
      )}
      {credentialError && (
        <div id="credential-error" role="alert" className="mt-6 flex gap-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          {credentialError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <Field label="Email" htmlFor="email" error={errors.email?.message} required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input id="email" type="email" autoComplete="email" placeholder="ban@vidu.vn" className="pl-10" invalid={!!errors.email} {...register('email')} />
          </div>
        </Field>
        <Field label="Mật khẩu" htmlFor="password" error={errors.password?.message} required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input id="password" type={showPw ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••" className="px-10" invalid={!!errors.password || !!credentialError} aria-describedby={credentialError ? 'credential-error' : undefined} {...register('password')} />
            <button type="button" onClick={() => setShowPw((s) => !s)} aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-md text-slate-500 hover:text-slate-700">
              {showPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting} disabled={waitSec > 0}>
          {!isSubmitting && <LogIn className="size-4" />}
          {waitSec > 0 ? `Thử lại sau ${waitSec}s` : 'Đăng nhập'}
        </Button>
      </form>

      <div className="mt-8">
        <p className="mb-3 text-center text-xs font-medium uppercase tracking-wider text-slate-500">Tài khoản demo</p>
        <div className="grid grid-cols-3 gap-2">
          {DEMO.map(({ email, label, icon: Icon }) => (
            <button
              key={email}
              type="button"
              onClick={() => {
                setValue('email', email, { shouldValidate: true })
                setValue('password', '123456', { shouldValidate: true })
              }}
              className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              <Icon className="size-5" />
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
