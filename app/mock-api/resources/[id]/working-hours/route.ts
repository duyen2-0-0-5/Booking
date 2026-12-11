import { handler, notFound, ok, parseBody, parseId } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { WorkingHoursSchema } from '@/lib/schemas'

type P = { id: string }

/** PUT /mock-api/resources/:id/working-hours  body: { days: WorkingDay[7] } */
export const PUT = handler<P>({ roles: ['ADMIN'] }, async ({ req, params }) => {
  const r = getDb().resources.find((x) => x.id === parseId(params.id))
  if (!r) throw notFound('Phòng/Nhân viên')
  const { days } = await parseBody(req, WorkingHoursSchema)
  r.workingHours = [...days].sort((a, b) => a.weekday - b.weekday)
  return ok(r)
})
