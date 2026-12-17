import { z } from 'zod'
import { availabilityFor, findBooking, MAX_DAYS_AHEAD, resolveServices } from '@/lib/mock/bookings'
import { handler, notFound, ok, parseId, validationError } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { addDays, vnDateString } from '@/lib/time'

type P = { id: string }

/**
 * GET /mock-api/resources/:id/available-slots?date=2026-12-10&serviceIds=1,2[&excludeBookingId=9]
 * `date` là ngày theo giờ Việt Nam. Trả về toàn bộ slot (cả slot bị khoá kèm lý do) bước 15 phút.
 */
export const GET = handler<P>({}, ({ req, params, user }) => {
  const resource = getDb().resources.find((r) => r.id === parseId(params.id))
  if (!resource) throw notFound('Phòng/Nhân viên')

  const sp = req.nextUrl.searchParams
  const date = sp.get('date') ?? ''
  if (!z.iso.date().safeParse(date).success) throw validationError({ date: 'Ngày không hợp lệ (YYYY-MM-DD)' })
  const today = vnDateString()
  if (date < today || date > addDays(today, MAX_DAYS_AHEAD)) {
    throw validationError({ date: `Chỉ đặt được trong ${MAX_DAYS_AHEAD} ngày tới` })
  }
  const ids = (sp.get('serviceIds') ?? '').split(',').filter(Boolean).map(Number)
  if (!ids.length || ids.some((n) => !Number.isInteger(n))) throw validationError({ serviceIds: 'Chọn ít nhất 1 dịch vụ' })
  const exclude = Number(sp.get('excludeBookingId')) || undefined
  // Dời lịch: dùng thời lượng đã chốt trong đơn (dịch vụ có thể đã đổi thời lượng hoặc ngừng bán)
  const services = exclude ? findBooking(exclude, user).services : resolveServices(ids)

  return ok(
    availabilityFor(resource, date, services, {
      excludeBookingId: exclude,
      viewerId: user.id,
    }),
  )
})
