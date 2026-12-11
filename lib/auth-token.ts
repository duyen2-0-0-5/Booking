/**
 * Token ký HMAC-SHA256 (dạng JWT rút gọn) dùng Web Crypto => chạy được cả trong
 * Route Handler (mock) lẫn proxy.ts. proxy.ts KHÔNG được dựa vào store trong bộ nhớ
 * (Next.js khuyến cáo), nên nó chỉ xác minh chữ ký để đọc role.
 */
import type { Role } from './schemas'

export const ACCESS_COOKIE = 'bk_at'
export const REFRESH_COOKIE = 'bk_rt'

export type AccessClaims = {
  typ: 'access'
  sub: number
  role: Role
  name: string
  email: string
  sid: string
  /** epoch seconds */
  exp: number
}

export type RefreshClaims = {
  typ: 'refresh'
  sub: number
  sid: string
  jti: string
  exp: number
}

type Claims = AccessClaims | RefreshClaims

const secret = () => process.env.MOCK_JWT_SECRET || 'dev-secret-change-me'
const enc = new TextEncoder()

function b64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64url(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? '' : '='.repeat(4 - (s.length % 4))
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

let keyPromise: Promise<CryptoKey> | null = null
function getKey() {
  keyPromise ??= crypto.subtle.importKey(
    'raw',
    enc.encode(secret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
  return keyPromise
}

export async function signToken(claims: Claims): Promise<string> {
  const payload = b64url(enc.encode(JSON.stringify(claims)))
  const sig = await crypto.subtle.sign('HMAC', await getKey(), enc.encode(payload))
  return `${payload}.${b64url(new Uint8Array(sig))}`
}

export type VerifyResult<T> =
  | { ok: true; claims: T; expired: boolean }
  | { ok: false }

/** Xác minh chữ ký. KHÔNG tự từ chối token hết hạn: trả cờ `expired` để nơi gọi quyết định. */
export async function verifyToken<T extends Claims>(
  token: string | undefined,
  typ: T['typ'],
): Promise<VerifyResult<T>> {
  if (!token) return { ok: false }
  const [payload, sig] = token.split('.')
  if (!payload || !sig) return { ok: false }
  try {
    const valid = await crypto.subtle.verify(
      'HMAC',
      await getKey(),
      fromB64url(sig) as BufferSource,
      enc.encode(payload),
    )
    if (!valid) return { ok: false }
    const claims = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as T
    if (claims.typ !== typ) return { ok: false }
    return { ok: true, claims, expired: claims.exp * 1000 <= Date.now() }
  } catch {
    return { ok: false }
  }
}

export function homeForRole(role: Role): string {
  return role === 'CUSTOMER' ? '/services' : '/admin'
}

/** Chống open redirect: chỉ nhận đường dẫn nội bộ dạng "/abc" */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null
  try {
    const u = new URL(next, 'http://internal.local')
    if (u.origin !== 'http://internal.local') return null
    return u.pathname + u.search + u.hash
  } catch {
    return null
  }
}
