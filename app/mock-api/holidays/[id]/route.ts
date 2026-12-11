import { handler, notFound, ok, parseId } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'

type P = { id: string }

export const DELETE = handler<P>({ roles: ['ADMIN'] }, ({ params }) => {
  const id = parseId(params.id)
  const db = getDb()
  if (!db.holidays.some((h) => h.id === id)) throw notFound('Ngày nghỉ')
  db.holidays = db.holidays.filter((h) => h.id !== id)
  return ok({ id })
})
