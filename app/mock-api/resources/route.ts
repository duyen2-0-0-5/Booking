import { handler, ok, parseBody, validationError } from '@/lib/mock/http'
import { getDb, nextId } from '@/lib/mock/store'
import { ResourceInputSchema, type Resource, type WorkingDay } from '@/lib/schemas'

export const GET = handler({}, ({ req }) => {
  const onlyActive = req.nextUrl.searchParams.get('active') === 'true'
  return ok(getDb().resources.filter((r) => !onlyActive || r.active))
})

const defaultHours = (): WorkingDay[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    isOff: weekday === 0,
    start: '08:00',
    end: '18:00',
    hasBreak: true,
    breakStart: '12:00',
    breakEnd: '13:00',
  }))

export const POST = handler({ roles: ['ADMIN'] }, async ({ req }) => {
  const input = await parseBody(req, ResourceInputSchema)
  const db = getDb()
  if (db.resources.some((r) => r.name.toLowerCase() === input.name.toLowerCase())) {
    throw validationError({ name: 'Tên đã tồn tại' })
  }
  const resource: Resource = { id: nextId('resource'), ...input, workingHours: defaultHours() }
  db.resources.push(resource)
  return ok(resource, { status: 201 })
})
