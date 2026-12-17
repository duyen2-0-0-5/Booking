import { findBooking } from '@/lib/mock/bookings'
import { handler, ok, parseId } from '@/lib/mock/http'

type P = { id: string }

export const GET = handler<P>({}, ({ params, user }) => ok(findBooking(parseId(params.id), user)))
