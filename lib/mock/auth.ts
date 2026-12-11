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
  // Cookie access sống bằng refresh để proxy.ts vẫn đọc được role khi token bên trong đã hết hạn
  // (khi đó API trả 401 AUTH_TOKEN_EXPIRED và FE tự refresh).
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
