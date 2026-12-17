import type { NextResponse } from 'next/server'
import { ACCESS_COOKIE, REFRESH_COOKIE, signToken } from '@/lib/auth-token'
import { getDb, type SessionRecord } from './store'
import type { UserRecord } from './seed'

const now = () => Math.floor(Date.now() / 1000)

export function createSession(userId: number): SessionRecord {
  const s: SessionRecord = {
    id: crypto.randomUUID(),
    userId,
    currentJti: crypto.randomUUID(),
    revoked: false,
    createdAt: Date.now(),
  }
  getDb().sessions.set(s.id, s)
  return s
}

/** Ký cặp token mới cho phiên và gắn vào cookie httpOnly */
export async function setAuthCookies(res: NextResponse, user: UserRecord, session: SessionRecord, secure = false) {
  const { config } = getDb()
  const access = await signToken({
    typ: 'access',
    sub: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    sid: session.id,
    exp: now() + config.accessTokenTtlSec,
  })
  const refresh = await signToken({
    typ: 'refresh',
    sub: user.id,
    sid: session.id,
    jti: session.currentJti,
    exp: now() + config.refreshTokenTtlSec,
  })
  // CỐ Ý: cookie access sống bằng REFRESH token, lâu hơn chính access token nằm bên trong.
  // Token hết hạn nhưng cookie còn => server đọc được token và trả AUTH_TOKEN_EXPIRED => FE tự refresh,
  // và proxy.ts vẫn đọc được role nên không đá người dùng ra /login.
  // ĐỪNG đổi thành accessTokenTtlSec "cho nhất quán": trình duyệt sẽ xoá cookie đúng lúc token hết hạn,
  // server chỉ còn trả AUTH_UNAUTHENTICATED => người dùng bị đăng xuất, hỏng toàn bộ luồng auto-refresh.
  res.cookies.set(ACCESS_COOKIE, access, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: config.refreshTokenTtlSec,
  })
  // Refresh token chỉ được gửi tới các endpoint auth
  res.cookies.set(REFRESH_COOKIE, refresh, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/mock-api/auth',
    maxAge: config.refreshTokenTtlSec,
  })
}

export function clearAuthCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 })
  res.cookies.set(REFRESH_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/mock-api/auth', maxAge: 0 })
}

export function publicUser(u: UserRecord) {
  return { id: u.id, email: u.email, name: u.name, role: u.role }
}
