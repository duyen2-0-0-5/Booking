import { nextStatus } from '@/lib/booking-state'
import { applyTransition, assertPolicy, assertVersion, findBooking, invalidTransition } from '@/lib/mock/bookings'
import { forbidden, handler, ok, parseBody, parseId, validationError } from '@/lib/mock/http'
import { CancelReasonSchema, TransitionInputSchema } from '@/lib/schemas'

type P = { id: string }

/** POST /mock-api/bookings/:id/transition   { action, version, reason? } */
export const POST = handler<P>({}, async ({ req, params, user }) => {
  const input = await parseBody(req, TransitionInputSchema)

  // ---- đoạn đồng bộ: kiểm tra version rồi ghi, không có await ở giữa ----
  const b = findBooking(parseId(params.id), user)
  if (user.role === 'CUSTOMER' && input.action !== 'CANCEL') throw forbidden()
  assertVersion(b, input.version)
  if (!nextStatus(b.status, input.action)) throw invalidTransition(b)
  assertPolicy(b, user)
  if (input.action === 'CANCEL' && user.role !== 'CUSTOMER') {
    const r = CancelReasonSchema.safeParse({ reason: input.reason ?? '' })
    if (!r.success) throw validationError({ reason: r.error.issues[0].message })
  }
  applyTransition(b, input.action, user, input.reason)
  return ok(b)
})
