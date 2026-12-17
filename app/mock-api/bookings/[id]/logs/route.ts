import { findBooking } from '@/lib/mock/bookings'
import { handler, ok, parseId } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'

type P = { id: string }

/** Lịch sử thay đổi, mới nhất trước */
export const GET = handler<P>({}, ({ params, user }) => {
  const b = findBooking(parseId(params.id), user)
  return ok(getDb().bookingLogs.filter((l) => l.bookingId === b.id).sort((x, y) => y.id - x.id))
})
