/**
 * Bộ khung chung cho mọi Route Handler của Mock API:
 *  - response chuẩn { success, data, error }
 *  - độ trễ ngẫu nhiên + lỗi 500 ngẫu nhiên (có thể tắt bằng config hoặc header x-mock-*)
 *  - xác thực access token từ cookie httpOnly + kiểm tra role
 */
import { NextResponse, type NextRequest } from 'next/server'
import type { z } from 'zod'
import type { ErrorCode } from '@/lib/api-types'
import { ACCESS_COOKIE, verifyToken, type AccessClaims } from '@/lib/auth-token'
import type { Role } from '@/lib/schemas'
import { getDb } from './store'

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export function ok<T>(data: T, init?: { status?: number; headers?: HeadersInit }) {
  return NextResponse.json({ success: true, data, error: null }, { status: init?.status ?? 200, headers: init?.headers })
}

export function fail(status: number, code: ErrorCode, message: string, details?: Record<string, unknown>) {
  return NextResponse.json({ success: false, data: null, error: { code, message, details } }, { status })
}

export const notFound = (what = 'Dữ liệu') => new HttpError(404, 'NOT_FOUND', `${what} không tồn tại`)
export const forbidden = () => new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này')

/** Lỗi validate từng field: details.fields = { name: 'Tên đã tồn tại' } */
export function validationError(fields: Record<string, string>, message = 'Dữ liệu không hợp lệ') {
  return new HttpError(400, 'VALIDATION_ERROR', message, { fields })
}

/** Đọc JSON body và validate bằng Zod schema dùng chung với FE */
export async function parseBody<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw validationError({}, 'Body không phải JSON hợp lệ')
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    const fields: Record<string, string> = {}
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_'
      fields[key] ??= issue.message
    }
    throw validationError(fields)
  }
  return result.data
}

export function parseId(raw: string | undefined): number {
  const id = Number(raw)
  if (!Number.isInteger(id) || id <= 0) throw notFound()
  return id
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function simulateLatency(req: NextRequest) {
  const { config } = getDb()
  const header = req.headers.get('x-mock-delay')
  if (header === 'off' || header === '0') return
  if (header && Number.isFinite(Number(header))) return sleep(Number(header))
  if (!config.latency) return
  const ms = config.latencyMinMs + Math.random() * (config.latencyMaxMs - config.latencyMinMs)
  return sleep(ms)
}

function maybeRandomError(req: NextRequest) {
  const header = req.headers.get('x-mock-error-rate')
  const rate = header !== null && Number.isFinite(Number(header)) ? Number(header) : getDb().config.errorRate
  if (rate > 0 && Math.random() < rate) {
    throw new HttpError(500, 'INTERNAL_ERROR', 'Lỗi máy chủ ngẫu nhiên (mock)')
  }
}

export type AuthUser = { id: number; role: Role; name: string; email: string; sid: string }

export async function authenticate(req: NextRequest): Promise<AuthUser> {
  const token = req.cookies.get(ACCESS_COOKIE)?.value
  if (!token) throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Bạn chưa đăng nhập')
  const v = await verifyToken<AccessClaims>(token, 'access')
  if (!v.ok) throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Token không hợp lệ')
  const session = getDb().sessions.get(v.claims.sid)
  if (!session || session.revoked) {
    throw new HttpError(401, 'AUTH_SESSION_REVOKED', 'Phiên đăng nhập đã bị thu hồi')
  }
  if (v.expired) throw new HttpError(401, 'AUTH_TOKEN_EXPIRED', 'Access token đã hết hạn')
  const { sub, role, name, email, sid } = v.claims
  return { id: sub, role, name, email, sid }
}

type Ctx<P> = { params: Promise<P> }
type HandlerArgs<P, A extends boolean> = {
  req: NextRequest
  params: P
  user: A extends true ? AuthUser : AuthUser | null
}

type Options<A extends boolean> = {
  /** Bắt buộc đăng nhập (mặc định true) */
  auth?: A
  /** Chỉ cho phép các role này */
  roles?: Role[]
  /** Có áp dụng lỗi 500 ngẫu nhiên không (mặc định true) */
  chaos?: boolean
}

export function handler<P = Record<string, string>, A extends boolean = true>(
  opts: Options<A>,
  fn: (args: HandlerArgs<P, A>) => Promise<Response> | Response,
) {
  return async (req: NextRequest, ctx: Ctx<P>): Promise<Response> => {
    try {
      await simulateLatency(req)
      if (opts.chaos !== false) maybeRandomError(req)
      const needAuth = opts.auth !== false
      const user = needAuth ? await authenticate(req) : null
      if (user && opts.roles && !opts.roles.includes(user.role)) throw forbidden()
      const params = ctx?.params ? await ctx.params : ({} as P)
      return await fn({ req, params, user: user as HandlerArgs<P, A>['user'] })
    } catch (e) {
      if (e instanceof HttpError) return fail(e.status, e.code, e.message, e.details)
      console.error('[mock-api]', e)
      return fail(500, 'INTERNAL_ERROR', 'Lỗi máy chủ không xác định')
    }
  }
}
