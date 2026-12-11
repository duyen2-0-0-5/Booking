import { REFRESH_COOKIE, verifyToken, type RefreshClaims } from '@/lib/auth-token'
import { fail, handler, ok } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { clearAuthCookies, publicUser, setAuthCookies } from '@/lib/mock/auth'

/**
 * Refresh token rotation:
 *  - mỗi lần refresh cấp refresh token mới, token cũ hết hiệu lực;
 *  - dùng lại token cũ => 401 AUTH_TOKEN_REUSED và THU HỒI CẢ PHIÊN.
 * Vì vậy nếu FE gọi refresh 2 lần song song (cùng cookie), lần thứ 2 sẽ làm cả phiên bị đăng xuất.
 */
export const POST = handler({ auth: false, chaos: false }, async ({ req }) => {
  const v = await verifyToken<RefreshClaims>(req.cookies.get(REFRESH_COOKIE)?.value, 'refresh')
  if (!v.ok || v.expired) {
    const res = fail(401, 'AUTH_UNAUTHENTICATED', 'Refresh token không hợp lệ hoặc đã hết hạn')
    clearAuthCookies(res)
    return res
  }

  // ---- Đoạn đồng bộ: kiểm tra rồi xoay token, KHÔNG có await ở giữa ----
  const db = getDb()
  const session = db.sessions.get(v.claims.sid)
  if (!session || session.revoked) {
    const res = fail(401, 'AUTH_SESSION_REVOKED', 'Phiên đăng nhập đã bị thu hồi')
    clearAuthCookies(res)
    return res
  }
  if (session.currentJti !== v.claims.jti) {
    session.revoked = true
    session.revokedReason = 'REFRESH_TOKEN_REUSED'
    const res = fail(401, 'AUTH_TOKEN_REUSED', 'Phát hiện dùng lại refresh token. Phiên đã bị thu hồi.')
    clearAuthCookies(res)
    return res
  }
  session.currentJti = crypto.randomUUID()
  // ----------------------------------------------------------------------

  const user = db.users.find((u) => u.id === session.userId)
  if (!user) {
    const res = fail(401, 'AUTH_UNAUTHENTICATED', 'Người dùng không tồn tại')
    clearAuthCookies(res)
    return res
  }
  const res = ok({ user: publicUser(user) })
  await setAuthCookies(res, user, session, req.nextUrl.protocol === 'https:')
  return res
})
