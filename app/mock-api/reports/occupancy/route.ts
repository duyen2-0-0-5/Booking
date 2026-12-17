import { handler, ok, parseQuery } from '@/lib/mock/http'
import { occupancyByResource } from '@/lib/mock/reports'
import { getDb } from '@/lib/mock/store'
import { DateRangeQuery } from '@/lib/schemas'

/** GET /mock-api/reports/occupancy?from&to — phút phục vụ của đơn COMPLETED / phút làm việc */
export const GET = handler({ roles: ['ADMIN', 'STAFF'] }, ({ req }) => {
  const { from, to } = parseQuery(req, DateRangeQuery(92))
  const { bookings, resources, holidays } = getDb()
  return ok(occupancyByResource(bookings, resources, holidays, from, to))
})
