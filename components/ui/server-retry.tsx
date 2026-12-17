'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { api } from '@/lib/api-client'
import { ApiError } from '@/lib/api-types'
import type { User } from '@/lib/schemas'
import { Card } from './card'
import { ErrorState } from './states'

/**
 * Hiện khi Server Component không lấy được dữ liệu. Lý do thường gặp nhất là access token hết hạn:
 * server không ghi được cookie nên không refresh được. Vì vậy:
 *  1. Tự thử 1 lần: gọi API qua api-client (có refresh token) rồi render lại phần server.
 *  2. Vẫn lỗi thì hiện màn hình lỗi với nút "Thử lại", chỉ ở khu vực này.
 */
export function ServerRetry({ skeleton }: { skeleton: ReactNode }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState<ApiError | null>(null)
  const started = useRef(false)

  const retry = useCallback(async () => {
    setChecking(true)
    try {
      await api<User>('/auth/me')
      setError(null)
      startTransition(() => router.refresh())
    } catch (e) {
      setError(e instanceof ApiError ? e : null)
    } finally {
      setChecking(false)
    }
  }, [router])

  useEffect(() => {
    if (started.current) return
    started.current = true
    void retry()
  }, [retry])

  if (checking || pending) return skeleton
  return <Card><ErrorState error={error} onRetry={() => void retry()} /></Card>
}
