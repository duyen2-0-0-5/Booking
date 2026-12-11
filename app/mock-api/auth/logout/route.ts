import { ACCESS_COOKIE, REFRESH_COOKIE, verifyToken, type AccessClaims, type RefreshClaims } from '@/lib/auth-token'
import { handler, ok } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { clearAuthCookies } from '@/lib/mock/auth'

export const POST = handler({ auth: false, chaos: false }, async ({ req }) => {
  const a = await verifyToken<AccessClaims>(req.cookies.get(ACCESS_COOKIE)?.value, 'access')
  const r = await verifyToken<RefreshClaims>(req.cookies.get(REFRESH_COOKIE)?.value, 'refresh')
  const sid = a.ok ? a.claims.sid : r.ok ? r.claims.sid : null
  if (sid) {
    const s = getDb().sessions.get(sid)
    if (s) {
      s.revoked = true
      s.revokedReason = 'LOGOUT'
    }
  }
  const res = ok({ loggedOut: true })
  clearAuthCookies(res)
  return res
})
