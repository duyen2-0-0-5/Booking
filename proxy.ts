/**
 * proxy.ts (Next.js 16, trước đây là middleware.ts)
 * Kiểm tra lạc quan (optimistic) trước khi render trang:
 *  - chưa đăng nhập  => /login?next=<url hiện tại>
 *  - sai role        => /403
 * Đây KHÔNG phải lớp bảo mật duy nhất: mọi API vẫn tự kiểm tra quyền.
 * Proxy không dùng store trong bộ nhớ (Next.js khuyến cáo không dựa vào global ở đây),
 * nên chỉ xác minh chữ ký token để đọc role.
 */
import { NextResponse, type NextRequest } from 'next/server'
import { ACCESS_COOKIE, homeForRole, verifyToken, type AccessClaims } from '@/lib/auth-token'
import type { Role } from '@/lib/schemas'

type Rule = { prefix: string; roles: Role[] }

/** Thứ tự: cụ thể trước, chung sau */
const RULES: Rule[] = [
  { prefix: '/admin/services', roles: ['ADMIN'] },
  { prefix: '/admin/resources', roles: ['ADMIN'] },
  { prefix: '/admin/working-hours', roles: ['ADMIN'] },
  { prefix: '/admin/holidays', roles: ['ADMIN'] },
  { prefix: '/admin', roles: ['ADMIN', 'STAFF'] },
  { prefix: '/services', roles: ['CUSTOMER'] },
]

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/')

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl
  const v = await verifyToken<AccessClaims>(req.cookies.get(ACCESS_COOKIE)?.value, 'access')
  const role = v.ok ? v.claims.role : null

  // Đã đăng nhập mà vào /login => về trang chủ của role (trừ khi bị đá ra kèm lý do)
  if (pathname === '/login') {
    if (role && !req.nextUrl.searchParams.has('reason')) {
      return NextResponse.redirect(new URL(homeForRole(role), req.url))
    }
    return NextResponse.next()
  }

  const rule = RULES.find((r) => matches(pathname, r.prefix))
  if (!rule) return NextResponse.next()

  if (!role) {
    const url = new URL('/login', req.url)
    url.searchParams.set('next', pathname + search)
    return NextResponse.redirect(url)
  }
  if (!rule.roles.includes(role)) {
    return NextResponse.redirect(new URL('/403', req.url))
  }
  return NextResponse.next()
}

export const config = {
  // Bỏ qua file tĩnh, ảnh và chính Mock API
  matcher: ['/((?!_next/static|_next/image|mock-api|favicon.ico|.*\\.[\\w]+$).*)'],
}
