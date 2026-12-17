/**
 * MỌI request tới API đều đi qua module này.
 * - Base URL đọc từ NEXT_PUBLIC_API_URL => đổi sang BE thật chỉ cần đổi biến môi trường.
 * - Token nằm trong cookie httpOnly => JS không đọc được token, chỉ cần `credentials: 'include'`.
 * - Tự động refresh khi gặp 401 AUTH_TOKEN_EXPIRED, và CHỈ refresh đúng 1 lần dù có nhiều request
 *   cùng nhận 401 (dùng chung 1 promise + khoá chéo tab bằng Web Locks).
 */
import { ApiError, isApiError, type ApiEnvelope, type ErrorCode } from './api-types'
import { broadcastAuth, onAuthMessage } from './auth-sync'
import { recordServerDate } from './server-clock'

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/mock-api'

export type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  /** false: không tự refresh / không tự đăng xuất (dùng cho chính các endpoint auth) */
  auth?: boolean
  /** Giữ request khi rời trang (dùng cho huỷ giữ chỗ) */
  keepalive?: boolean
  /** false: không tự chuyển về /403 khi gặp FORBIDDEN */
  redirectOnForbidden?: boolean
}

/** Các mã 401 không thể cứu bằng refresh => đăng xuất */
const FATAL_AUTH: ErrorCode[] = ['AUTH_TOKEN_REUSED', 'AUTH_UNAUTHENTICATED', 'AUTH_SESSION_REVOKED']

async function send<T>(path: string, opts: ApiOptions): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...opts.headers }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      credentials: 'include',
      cache: 'no-store',
      signal: opts.signal,
      keepalive: opts.keepalive,
    })
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e
    throw new ApiError(0, 'NETWORK_ERROR', 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng.')
  }

  recordServerDate(res.headers.get('date'))

  let json: ApiEnvelope<T>
  try {
    json = await res.json()
  } catch {
    throw new ApiError(res.status, 'INTERNAL_ERROR', `Phản hồi không hợp lệ từ máy chủ (HTTP ${res.status})`)
  }
  if (!json.success) {
    throw new ApiError(res.status, json.error.code, json.error.message, json.error.details)
  }
  return json.data
}

/* ------------------------------ Refresh 1 lần ------------------------------ */

/** Tăng sau mỗi lần refresh thành công. Dùng để biết request có được gửi TRƯỚC lần refresh gần nhất không. */
let authEpoch = 0
let refreshing: Promise<void> | null = null
let lastRefreshByOtherTab = 0

if (typeof window !== 'undefined') {
  onAuthMessage((m) => {
    if (m.type === 'refreshed') {
      lastRefreshByOtherTab = m.at
      authEpoch++
    }
  })
}

/** Khoá chéo tab: 2 tab không được cùng gửi refresh với cùng 1 cookie (sẽ bị coi là dùng lại token). */
async function withCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('booking-auth-refresh', fn) as Promise<T>
  }
  return fn()
}

export function refreshSession(): Promise<void> {
  if (refreshing) return refreshing
  const startedAt = Date.now()
  refreshing = (async () => {
    try {
      await withCrossTabLock(async () => {
        // Trong lúc chờ khoá, tab khác đã refresh xong => cookie mới đã có, không cần gọi nữa
        if (lastRefreshByOtherTab >= startedAt) return
        await send('/auth/refresh', { method: 'POST', auth: false })
        broadcastAuth({ type: 'refreshed', at: Date.now() })
      })
      authEpoch++
    } catch (e) {
      if (isApiError(e) && e.status === 401) void forceLogout(e.code)
      throw e
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

/* --------------------------------- Đăng xuất -------------------------------- */

let loggingOut = false

/** Đăng xuất cưỡng bức (token bị dùng lại, phiên bị thu hồi...) và báo cho các tab khác */
export async function forceLogout(reason?: string) {
  if (loggingOut || typeof window === 'undefined') return
  loggingOut = true
  // Xoá cookie phía server để proxy.ts không còn coi là đã đăng nhập
  await send('/auth/logout', { method: 'POST', auth: false }).catch(() => {})
  broadcastAuth({ type: 'logout', reason })
  const next = window.location.pathname + window.location.search
  const qs = new URLSearchParams({ next })
  if (reason) qs.set('reason', reason)
  window.location.assign(`/login?${qs}`)
}

/* ----------------------------------- API ----------------------------------- */

export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const epochAtSend = authEpoch
  try {
    return await send<T>(path, opts)
  } catch (e) {
    if (!isApiError(e) || opts.auth === false) throw e

    if (e.code === 'AUTH_TOKEN_EXPIRED') {
      // Đã có lần refresh hoàn tất kể từ lúc request này được gửi => chỉ cần gửi lại
      if (epochAtSend === authEpoch) await refreshSession()
      return await send<T>(path, opts)
    }
    if (FATAL_AUTH.includes(e.code)) {
      void forceLogout(e.code)
    } else if (e.code === 'FORBIDDEN' && opts.redirectOnForbidden !== false && typeof window !== 'undefined') {
      window.location.assign('/403')
    }
    throw e
  }
}

export const apiGet = <T>(path: string, signal?: AbortSignal) => api<T>(path, { signal })
