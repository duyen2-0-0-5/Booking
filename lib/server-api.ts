import 'server-only'
import { cookies } from 'next/headers'
import type { ApiEnvelope } from './api-types'
import { ACCESS_COOKIE } from './auth-token'

/** Không suy ra từ header Host: cookie đăng nhập chỉ được gửi tới địa chỉ do chính mình cấu hình */
function apiBase() {
  const base = process.env.NEXT_PUBLIC_API_URL || '/mock-api'
  if (/^https?:\/\//.test(base)) return base
  const origin = process.env.INTERNAL_API_ORIGIN || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:${process.env.PORT || 3000}`)
  return origin + base
}

/**
 * GET từ Server Component, chuyển tiếp access token của người dùng.
 * Trả null với MỌI lỗi: Server Component không ghi được cookie nên không refresh token được.
 * Khi đó component phía client tự tải lại qua api-client (có refresh, có màn hình lỗi và nút Thử lại).
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value
  if (!token) return null
  try {
    const res = await fetch(apiBase() + path, {
      headers: { Accept: 'application/json', Cookie: `${ACCESS_COOKIE}=${token}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    })
    const json = (await res.json()) as ApiEnvelope<T>
    return json.success ? json.data : null
  } catch {
    return null
  }
}
