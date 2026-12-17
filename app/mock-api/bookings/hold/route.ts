import { assertSlotBookable, HOLD_TTL_SEC, resolveResource, resolveServices } from '@/lib/mock/bookings'
import { handler, ok, parseBody } from '@/lib/mock/http'
import { expireOverdue } from '@/lib/mock/expire'
import { notifyChange } from '@/lib/mock/journal'
import { getDb } from '@/lib/mock/store'
import { HoldInputSchema, type Hold } from '@/lib/schemas'

/**
 * POST /mock-api/bookings/hold — giữ chỗ tạm 5 phút.
 * Trong thời gian giữ, slot bị khoá với người khác. Mỗi người chỉ giữ 1 chỗ tại một thời điểm.
 */
export const POST = handler({ roles: ['CUSTOMER', 'ADMIN', 'STAFF'] }, async ({ req, user }) => {
  const input = await parseBody(req, HoldInputSchema)

  // ---- đoạn đồng bộ ----
  const db = getDb()
  expireOverdue()
  for (const [id, h] of db.holds) if (h.userId === user.id) db.holds.delete(id)

  const resource = resolveResource(input.resourceId)
  const services = resolveServices(input.serviceIds)
  const { summary } = assertSlotBookable(resource, services, input.startAt, { viewerId: user.id })

  const startMs = Date.parse(input.startAt)
  const expiresAt = Date.now() + HOLD_TTL_SEC * 1000
  const id = crypto.randomUUID()
  const blockedUntil = new Date(startMs + (summary.durationMin + summary.cleanupMin) * 60_000).toISOString()
  db.holds.set(id, { id, userId: user.id, resourceId: resource.id, startAt: new Date(startMs).toISOString(), blockedUntil, expiresAt })
  notifyChange()

  const hold: Hold = {
    id,
    resourceId: resource.id,
    startAt: new Date(startMs).toISOString(),
    blockedUntil,
    expiresAt: new Date(expiresAt).toISOString(),
    ttlSec: HOLD_TTL_SEC,
  }
  return ok(hold, { status: 201 })
})
