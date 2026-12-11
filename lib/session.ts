import 'server-only'
import { cookies } from 'next/headers'
import { ACCESS_COOKIE, verifyToken, type AccessClaims } from './auth-token'
import type { User } from './schemas'

/**
 * Đọc người dùng hiện tại từ cookie (chỉ để hiển thị tên/role ở layout).
 * Không phải nơi kiểm tra quyền: quyền luôn được kiểm tra lại ở API.
 */
export async function getCurrentUser(): Promise<User | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value
  const v = await verifyToken<AccessClaims>(token, 'access')
  if (!v.ok) return null
  const { sub, role, name, email } = v.claims
  return { id: sub, role, name, email }
}
