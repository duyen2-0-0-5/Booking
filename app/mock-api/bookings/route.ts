import { NextResponse } from 'next/server'
import { z } from 'zod'
import { canReschedule } from '@/lib/booking-state'
import { assertSlotBookable, resolveResource, resolveServices } from '@/lib/mock/bookings'
import { expireOverdue } from '@/lib/mock/expire'
import { handler, HttpError, ok, parseBody, parseQuery, validationError } from '@/lib/mock/http'
import { addLog } from '@/lib/mock/journal'
import { buildBooking } from '@/lib/mock/seed'
import { getDb, nextId } from '@/lib/mock/store'
import { BookingStatusSchema, CreateBookingSchema, VnDateSchema, type Booking, type Paginated } from '@/lib/schemas'
import { fold } from '@/lib/text'
import { vnDateString } from '@/lib/time'

const IDEM_TTL_MS = 24 * 60 * 60 * 1000

function envelope(status: number, body: unknown, replayed = false) {
  return NextResponse.json(body, {
    status,
    headers: { Date: new Date().toUTCString(), ...(replayed && { 'Idempotent-Replayed': 'true' }) },
  })
}

/**
 * POST /mock-api/bookings   Header: Idempotency-Key: <uuid>
 *
 * Mọi bước "kiểm tra idempotency -> kiểm tra trùng -> ghi đơn" nằm trong MỘT đoạn đồng bộ
 * (không có await ở giữa). Node.js chạy JS đơn luồng nên 2 request đến cùng lúc không thể
 * cùng lọt qua bước kiểm tra trước khi một trong hai kịp ghi.
 */
export const POST = handler({ roles: ['CUSTOMER', 'ADMIN', 'STAFF'] }, async ({ req, user }) => {
  const key = req.headers.get('idempotency-key')?.trim()
  if (!key || key.length < 8 || key.length > 100) {
    throw validationError({ idempotencyKey: 'Thiếu header Idempotency-Key' })
  }
  // await cuối cùng — sau dòng này KHÔNG còn await nào nữa
  const input = await parseBody(req, CreateBookingSchema)

  // ======================== ĐOẠN ĐỒNG BỘ ========================
  const db = getDb()
  const now = Date.now()
  for (const [k, r] of db.idempotency) if (now - r.createdAt > IDEM_TTL_MS) db.idempotency.delete(k)
  expireOverdue(now)

  const scopedKey = `${user.id}:${key}`
  const fingerprint = JSON.stringify({
    resourceId: input.resourceId,
    serviceIds: [...input.serviceIds].sort((a, b) => a - b),
    startAt: new Date(input.startAt).toISOString(),
    note: input.note,
  })
  const prev = db.idempotency.get(scopedKey)
  if (prev) {
    if (prev.fingerprint !== fingerprint) {
      throw new HttpError(422, 'IDEMPOTENCY_KEY_MISMATCH', 'Idempotency-Key đã được dùng cho một yêu cầu khác')
    }
    return envelope(prev.status, prev.body, true)
  }

  // Lưu kết quả (thành công hoặc lỗi nghiệp vụ) cho key này để lần gửi lại trả đúng response lần đầu
  const remember = (status: number, body: unknown) => {
    db.idempotency.set(scopedKey, { userId: user.id, fingerprint, status, body, createdAt: now })
    return envelope(status, body)
  }

  try {
    const resource = resolveResource(input.resourceId)
    const services = resolveServices(input.serviceIds)
    if (input.holdId) {
      const hold = db.holds.get(input.holdId)
      if (hold && hold.userId !== user.id) throw validationError({ holdId: 'Giữ chỗ không thuộc về bạn' })
    }
    assertSlotBookable(resource, services, input.startAt, { viewerId: user.id })

    const id = nextId('booking')
    const booking = buildBooking({
      id,
      customer: { id: user.id, name: user.name },
      resource,
      services,
      start: new Date(input.startAt),
      status: 'PENDING',
      note: input.note,
    })
    db.bookings.push(booking)
    addLog(booking, user, { action: 'CREATE', from: null })
    // Đã có đơn => bỏ giữ chỗ của người này ở đúng giờ đó, kể cả khi client không gửi holdId
    for (const [hid, h] of db.holds) {
      if (h.userId === user.id && h.resourceId === resource.id && h.startAt === booking.startAt) db.holds.delete(hid)
    }
    return remember(201, { success: true, data: booking, error: null })
  } catch (e) {
    if (e instanceof HttpError) {
      return remember(e.status, { success: false, data: null, error: { code: e.code, message: e.message, details: e.details } })
    }
    throw e
  }
  // ===============================================================
})

const ListQuerySchema = z.object({
  /** upcoming: chưa kết thúc, gần nhất trước. history: phần còn lại, mới nhất trước */
  scope: z.enum(['upcoming', 'history']).optional(),
  status: BookingStatusSchema.optional(),
  resourceId: z.coerce.number().int().positive().optional(),
  from: VnDateSchema.optional(),
  to: VnDateSchema.optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
})

/**
 * GET /mock-api/bookings?scope&status&resourceId&from&to&q&page&pageSize
 * `from`/`to` là ngày theo giờ Việt Nam (gồm cả 2 đầu). Khách chỉ thấy đơn của mình.
 */
export const GET = handler({}, ({ req, user }) => {
  const { scope, status, resourceId, from, to, q, page, pageSize } = parseQuery(req, ListQuerySchema)
  const now = Date.now()
  const needle = q && fold(q)
  const list = getDb().bookings.filter((b) => {
    if (user.role === 'CUSTOMER' && b.customerId !== user.id) return false
    if (scope) {
      const upcoming = canReschedule(b.status) && Date.parse(b.endAt) > now
      if (upcoming !== (scope === 'upcoming')) return false
    }
    if (status && b.status !== status) return false
    if (resourceId && b.resourceId !== resourceId) return false
    const day = vnDateString(b.startAt)
    if ((from && day < from) || (to && day > to)) return false
    return !needle || fold(b.code).includes(needle) || fold(b.customerName).includes(needle)
  })
  const dir = scope === 'upcoming' ? 1 : -1
  list.sort((a, b) => dir * (a.startAt.localeCompare(b.startAt) || a.id - b.id))
  const result: Paginated<Booking> = { items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pageSize }
  return ok(result)
})
