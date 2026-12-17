/** Trang nào dành cho role nào. Dùng chung cho proxy.ts (chặn) và form đăng nhập (chọn trang đến). */
import type { Role } from './schemas'

type Rule = { prefix: string; roles: Role[] }

/** Thứ tự: cụ thể trước, chung sau */
const RULES: Rule[] = [
  { prefix: '/admin/services', roles: ['ADMIN'] },
  { prefix: '/admin/resources', roles: ['ADMIN'] },
  { prefix: '/admin/working-hours', roles: ['ADMIN'] },
  { prefix: '/admin/holidays', roles: ['ADMIN'] },
  { prefix: '/admin', roles: ['ADMIN', 'STAFF'] },
  { prefix: '/services', roles: ['CUSTOMER'] },
  { prefix: '/booking', roles: ['CUSTOMER'] },
  { prefix: '/my-bookings', roles: ['CUSTOMER'] },
]

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/')

export const ruleFor = (pathname: string) => RULES.find((r) => matches(pathname, r.prefix))

/**
 * Đăng nhập xong có nên quay lại `path` không. Link cũ có thể thuộc về tài khoản khác role
 * (Admin đăng xuất ở /admin, Khách đăng nhập tiếp) => đưa về trang chủ thay vì ném thẳng vào /403.
 */
export function canLandOn(role: Role, path: string): boolean {
  const pathname = path.split(/[?#]/)[0]
  if (pathname === '/403' || pathname === '/login') return false
  return ruleFor(pathname)?.roles.includes(role) ?? true
}
