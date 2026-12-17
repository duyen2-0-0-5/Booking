import { z } from 'zod'
import { handler, ok, parseQuery } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { BookingStatusSchema, DateRangeQuery } from '@/lib/schemas'
import { vnDateString } from '@/lib/time'

const QuerySchema = DateRangeQuery(31).and(
  z.object({
    resourceIds: z.string().transform((s) => s.split(',').map(Number)).pipe(z.array(z.number().int().positive())).optional(),
    status: z.string().transform((s) => s.split(',')).pipe(z.array(BookingStatusSchema)).optional(),
  }),
)

/** GET /mock-api/bookings/calendar?from&to&resourceIds=1,2&status=PENDING,CONFIRMED — ngày theo giờ VN, tối đa 31 ngày */
export const GET = handler({ roles: ['ADMIN', 'STAFF'] }, ({ req }) => {
  const { from, to, resourceIds, status } = parseQuery(req, QuerySchema)
  const list = getDb().bookings.filter((b) => {
    const day = vnDateString(b.startAt)
    return day >= from && day <= to && (!resourceIds || resourceIds.includes(b.resourceId)) && (!status || status.includes(b.status))
  })
  return ok(list.sort((a, b) => a.startAt.localeCompare(b.startAt) || a.id - b.id))
})
