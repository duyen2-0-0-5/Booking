/**
 * Kiểu dữ liệu + Zod schema DÙNG CHUNG cho Mock API và Frontend.
 * Mock validate request bằng đúng các schema này, FE validate form cũng bằng chúng.
 */
import { z } from 'zod'

/* ----------------------------- Người dùng ----------------------------- */

export const RoleSchema = z.enum(['ADMIN', 'STAFF', 'CUSTOMER'])
export type Role = z.infer<typeof RoleSchema>

export const UserSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  role: RoleSchema,
})
export type User = z.infer<typeof UserSchema>

export const LoginInputSchema = z.object({
  email: z.string().trim().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
})
export type LoginInput = z.infer<typeof LoginInputSchema>

/* ------------------------------ Dịch vụ ------------------------------ */

export const ServiceInputSchema = z.object({
  name: z.string().trim().min(2, 'Tên tối thiểu 2 ký tự').max(80, 'Tên tối đa 80 ký tự'),
  description: z.string().trim().max(300, 'Mô tả tối đa 300 ký tự'),
  durationMin: z
    .number({ error: 'Vui lòng nhập số phút' })
    .int('Phải là số nguyên')
    .min(5, 'Tối thiểu 5 phút')
    .max(480, 'Tối đa 480 phút')
    .multipleOf(5, 'Phải là bội số của 5'),
  cleanupMin: z
    .number({ error: 'Vui lòng nhập số phút' })
    .int('Phải là số nguyên')
    .min(0, 'Không được âm')
    .max(120, 'Tối đa 120 phút'),
  price: z
    .number({ error: 'Vui lòng nhập giá' })
    .int('Giá phải là số nguyên')
    .min(0, 'Giá không được âm')
    .max(100_000_000, 'Giá tối đa 100.000.000đ'),
  active: z.boolean(),
})
export type ServiceInput = z.infer<typeof ServiceInputSchema>
export const ServiceSchema = ServiceInputSchema.extend({ id: z.number() })
export type Service = z.infer<typeof ServiceSchema>

/* --------------------------- Phòng / Nhân viên --------------------------- */

export const ResourceTypeSchema = z.enum(['STAFF', 'ROOM'])
export type ResourceType = z.infer<typeof ResourceTypeSchema>

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const time = (label: string) => z.string().regex(TIME_RE, `${label} không hợp lệ (HH:mm)`)

export const WorkingDaySchema = z
  .object({
    /** 0 = Chủ nhật ... 6 = Thứ bảy (giống Date.getDay) */
    weekday: z.number().int().min(0).max(6),
    isOff: z.boolean(),
    start: time('Giờ mở'),
    end: time('Giờ đóng'),
    hasBreak: z.boolean(),
    breakStart: time('Giờ nghỉ'),
    breakEnd: time('Giờ nghỉ'),
  })
  .superRefine((d, ctx) => {
    if (d.isOff) return
    if (d.start >= d.end) {
      ctx.addIssue({ code: 'custom', path: ['end'], message: 'Giờ đóng phải sau giờ mở' })
    }
    if (d.hasBreak) {
      if (d.breakStart >= d.breakEnd) {
        ctx.addIssue({ code: 'custom', path: ['breakEnd'], message: 'Kết thúc nghỉ phải sau bắt đầu' })
      }
      if (d.breakStart < d.start || d.breakEnd > d.end) {
        ctx.addIssue({ code: 'custom', path: ['breakStart'], message: 'Giờ nghỉ phải nằm trong giờ làm' })
      }
    }
  })
export type WorkingDay = z.infer<typeof WorkingDaySchema>

export const WorkingHoursSchema = z.object({
  days: z
    .array(WorkingDaySchema)
    .length(7, 'Phải đủ 7 ngày trong tuần')
    .refine((days) => new Set(days.map((d) => d.weekday)).size === days.length, 'Mỗi thứ chỉ được khai báo một lần'),
})
export type WorkingHoursInput = z.infer<typeof WorkingHoursSchema>

export const ResourceInputSchema = z.object({
  name: z.string().trim().min(2, 'Tên tối thiểu 2 ký tự').max(60, 'Tên tối đa 60 ký tự'),
  type: ResourceTypeSchema,
  description: z.string().trim().max(200, 'Mô tả tối đa 200 ký tự'),
  active: z.boolean(),
})
export type ResourceInput = z.infer<typeof ResourceInputSchema>
export const ResourceSchema = ResourceInputSchema.extend({
  id: z.number(),
  workingHours: z.array(WorkingDaySchema),
})
export type Resource = z.infer<typeof ResourceSchema>

/** Dùng cho PATCH bật/tắt nhanh */
export const ActivePatchSchema = z.object({ active: z.boolean() })

/* ------------------------------ Ngày nghỉ ------------------------------ */

export const HolidayInputSchema = z.object({
  /** Phải là ngày có thật (31/02 bị từ chối) */
  date: z.iso.date('Vui lòng chọn ngày'),
  /** null = áp dụng cho tất cả phòng/nhân viên */
  resourceId: z.number().nullable(),
  reason: z.string().trim().min(2, 'Lý do tối thiểu 2 ký tự').max(120, 'Lý do tối đa 120 ký tự'),
})
export type HolidayInput = z.infer<typeof HolidayInputSchema>
export const HolidaySchema = HolidayInputSchema.extend({ id: z.number() })
export type Holiday = z.infer<typeof HolidaySchema>

/* ------------------------------- Đơn đặt lịch ------------------------------- */

export const BookingStatusSchema = z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'EXPIRED'])
export type BookingStatus = z.infer<typeof BookingStatusSchema>

/** Trạng thái còn chiếm chỗ trên lịch */
export const BLOCKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW']

export type BookingService = Pick<Service, 'id' | 'name' | 'durationMin' | 'cleanupMin' | 'price'>

export type Booking = {
  id: number
  code: string
  customerId: number
  customerName: string
  resourceId: number
  resourceName: string
  services: BookingService[]
  totalPrice: number
  totalDurationMin: number
  /** ISO UTC */
  startAt: string
  /** Hết giờ phục vụ */
  endAt: string
  /** endAt + thời gian dọn dẹp — khoảng chiếm chỗ thật sự */
  blockedUntil: string
  status: BookingStatus
  version: number
  note: string
  createdAt: string
  updatedAt: string
}

/** Số dịch vụ tối đa trong 1 đơn */
export const MAX_SERVICES = 5

export const CreateBookingSchema = z.object({
  resourceId: z.number().int().positive('Vui lòng chọn phòng/nhân viên'),
  serviceIds: z.array(z.number().int().positive()).min(1, 'Chọn ít nhất 1 dịch vụ').max(MAX_SERVICES, `Tối đa ${MAX_SERVICES} dịch vụ`),
  startAt: z.iso.datetime({ message: 'Vui lòng chọn giờ' }),
  note: z.string().trim().max(300, 'Ghi chú tối đa 300 ký tự'),
  holdId: z.string().optional(),
})
export type CreateBookingInput = z.infer<typeof CreateBookingSchema>

export const HoldInputSchema = CreateBookingSchema.pick({ resourceId: true, serviceIds: true, startAt: true })
export type HoldInput = z.infer<typeof HoldInputSchema>

export type Hold = { id: string; resourceId: number; startAt: string; blockedUntil: string; expiresAt: string; ttlSec: number }

/* ------------------------- Chuyển trạng thái, dời lịch, log ------------------------- */

const VersionSchema = z.number().int().positive('Thiếu version của đơn')

export const TransitionInputSchema = z.object({
  action: z.enum(['CONFIRM', 'COMPLETE', 'CANCEL', 'NO_SHOW']),
  /** version FE đang giữ — khác với server thì 409 BOOKING_VERSION_CONFLICT */
  version: VersionSchema,
  reason: z.string().trim().max(200, 'Lý do tối đa 200 ký tự').optional(),
})
export type TransitionInput = z.infer<typeof TransitionInputSchema>

/** Admin/Staff huỷ đơn bắt buộc nhập lý do */
export const CancelReasonSchema = z.object({
  reason: z.string().trim().min(3, 'Vui lòng nhập lý do (tối thiểu 3 ký tự)').max(200, 'Lý do tối đa 200 ký tự'),
})

export const RescheduleInputSchema = z.object({
  startAt: z.iso.datetime({ message: 'Vui lòng chọn giờ mới' }),
  version: VersionSchema,
})
export type RescheduleInput = z.infer<typeof RescheduleInputSchema>

export type BookingLog = {
  id: number
  bookingId: number
  actorName: string
  actorRole: Role | 'SYSTEM'
  action: 'CREATE' | 'CONFIRM' | 'COMPLETE' | 'CANCEL' | 'NO_SHOW' | 'EXPIRE' | 'RESCHEDULE'
  /** null khi tạo mới */
  from: BookingStatus | null
  to: BookingStatus
  reason: string
  /** Chỉ có khi dời lịch */
  oldStartAt?: string
  newStartAt?: string
  at: string
}

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number }

/* ------------------------------- Calendar, báo cáo ------------------------------- */

/** Ngày theo giờ Việt Nam: 'YYYY-MM-DD', phải là ngày có thật */
export const VnDateSchema = z.iso.date('Ngày không hợp lệ')

/** Query `from`/`to` (gồm cả 2 đầu), giới hạn số ngày */
export const DateRangeQuery = (maxDays: number) =>
  z
    .object({ from: VnDateSchema, to: VnDateSchema })
    .refine((v) => v.from <= v.to, { path: ['to'], message: 'Ngày kết thúc phải sau ngày bắt đầu' })
    .refine((v) => Date.parse(v.to) - Date.parse(v.from) < maxDays * 86_400_000, { path: ['to'], message: `Tối đa ${maxDays} ngày` })

export type RevenueReport = { days: { date: string; revenue: number; count: number }[]; totalRevenue: number; totalCount: number }
export type OccupancyRow = { resourceId: number; resourceName: string; servedMin: number; workingMin: number; /** 0..1 */ rate: number }
