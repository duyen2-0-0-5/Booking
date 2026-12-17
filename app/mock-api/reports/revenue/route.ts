import { handler, ok, parseQuery } from '@/lib/mock/http'
import { revenueByDay } from '@/lib/mock/reports'
import { getDb } from '@/lib/mock/store'
import { DateRangeQuery } from '@/lib/schemas'

/** GET /mock-api/reports/revenue?from&to — chỉ đơn COMPLETED, nhóm theo ngày giờ VN, ngày không có đơn trả 0 */
export const GET = handler({ roles: ['ADMIN', 'STAFF'] }, ({ req }) => {
  const { from, to } = parseQuery(req, DateRangeQuery(92))
  return ok(revenueByDay(getDb().bookings, from, to))
})
