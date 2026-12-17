import { z } from 'zod'
import { BookingStatusSchema } from './schemas'

const id = z.string().regex(/^[1-9]\d{0,8}$/)
const SCHEMA = { status: BookingStatusSchema, resourceId: id, from: z.iso.date(), to: z.iso.date() }

export const BOOKING_FILTER_KEYS = ['status', 'resourceId', 'from', 'to', 'q'] as const
export type BookingFilterKey = (typeof BOOKING_FILTER_KEYS)[number]
export const MAX_QUERY = 80

/** Đọc bộ lọc bảng đơn từ URL. Giá trị sai (sửa tay, link cũ) thì bỏ qua, không làm hỏng trang. */
export function parseBookingFilters(sp: URLSearchParams): Record<BookingFilterKey, string> & { page: number } {
  const pick = (k: keyof typeof SCHEMA) => SCHEMA[k].safeParse(sp.get(k)).data ?? ''
  return {
    status: pick('status'),
    resourceId: pick('resourceId'),
    from: pick('from'),
    to: pick('to'),
    q: (sp.get('q') ?? '').slice(0, MAX_QUERY),
    page: Number(id.safeParse(sp.get('page')).data ?? 1),
  }
}
