import { CalendarCheck, CalendarOff, CalendarRange, Clock, KeyRound, LayoutDashboard, ListChecks, Users, type LucideIcon } from 'lucide-react'
import type { Role } from '@/lib/schemas'

export type NavItem = { href: string; label: string; icon: LucideIcon; roles: Role[]; exact?: boolean }

export const ADMIN_NAV: NavItem[] = [
  { href: '/admin', label: 'Tổng quan', icon: LayoutDashboard, roles: ['ADMIN', 'STAFF'], exact: true },
  { href: '/admin/calendar', label: 'Lịch', icon: CalendarRange, roles: ['ADMIN', 'STAFF'] },
  { href: '/admin/bookings', label: 'Quản lý đơn', icon: CalendarCheck, roles: ['ADMIN', 'STAFF'] },
  { href: '/admin/services', label: 'Dịch vụ', icon: ListChecks, roles: ['ADMIN'] },
  { href: '/admin/resources', label: 'Phòng & Nhân viên', icon: Users, roles: ['ADMIN'] },
  { href: '/admin/working-hours', label: 'Giờ làm việc', icon: Clock, roles: ['ADMIN'] },
  { href: '/admin/holidays', label: 'Ngày nghỉ', icon: CalendarOff, roles: ['ADMIN'] },
  { href: '/admin/token-test', label: 'Kiểm thử token', icon: KeyRound, roles: ['ADMIN', 'STAFF'] },
]
