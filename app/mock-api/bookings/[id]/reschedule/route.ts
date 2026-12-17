import { canReschedule } from '@/lib/booking-state'
import { applyReschedule, assertPolicy, assertSlotBookable, assertVersion, findBooking, invalidTransition, resolveResource } from '@/lib/mock/bookings'
import { handler, ok, parseBody, parseId, validationError } from '@/lib/mock/http'
import { RescheduleInputSchema } from '@/lib/schemas'

type P = { id: string }

/** POST /mock-api/bookings/:id/reschedule   { startAt, version } */
export const POST = handler<P>({}, async ({ req, params, user }) => {
  const input = await parseBody(req, RescheduleInputSchema)

  // ---- đoạn đồng bộ: version -> trạng thái -> chính sách -> trùng giờ -> ghi ----
  const b = findBooking(parseId(params.id), user)
  assertVersion(b, input.version)
  if (!canReschedule(b.status)) throw invalidTransition(b)
  assertPolicy(b, user)
  if (Date.parse(input.startAt) === Date.parse(b.startAt)) throw validationError({ startAt: 'Giờ mới trùng với giờ hiện tại' })
  assertSlotBookable(resolveResource(b.resourceId), b.services, input.startAt, { excludeBookingId: b.id, viewerId: user.id })
  applyReschedule(b, input.startAt, user)
  return ok(b)
})
