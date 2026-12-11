import { handler, ok } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { vnDateString } from '@/lib/time'

/** Số liệu tổng quan cho trang Admin */
export const GET = handler({ roles: ['ADMIN', 'STAFF'] }, () => {
  const db = getDb()
  const today = vnDateString()
  return ok({
    services: db.services.length,
    activeServices: db.services.filter((s) => s.active).length,
    resources: db.resources.length,
    activeResources: db.resources.filter((r) => r.active).length,
    upcomingHolidays: db.holidays.filter((h) => h.date >= today).length,
    activeSessions: [...db.sessions.values()].filter((s) => !s.revoked).length,
  })
})
