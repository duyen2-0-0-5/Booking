/** Ghi nhận thay đổi của đơn: log, version, và báo cho các kết nối SSE đang mở. */
import type { Booking, BookingLog, BookingStatus, Role } from '@/lib/schemas'
import { getDb, nextId } from './store'

export type Actor = { name: string; role: Role | 'SYSTEM' }
export const SYSTEM_ACTOR: Actor = { name: 'Hệ thống', role: 'SYSTEM' }

/** Ghi log SAU khi đơn đã đổi (đọc trạng thái mới từ chính đơn) */
export function addLog(
  b: Booking,
  actor: Actor,
  entry: { action: BookingLog['action']; from: BookingStatus | null; reason?: string; oldStartAt?: string; newStartAt?: string },
) {
  getDb().bookingLogs.push({
    id: nextId('log'),
    bookingId: b.id,
    actorName: actor.name,
    actorRole: actor.role,
    to: b.status,
    at: new Date().toISOString(),
    ...entry,
    reason: entry.reason ?? '',
  })
  notifyChange()
}

export function touch(b: Booking) {
  b.version += 1
  b.updatedAt = new Date().toISOString()
}

/* ---------------- Kênh báo thay đổi (dùng cho /mock-api/events) ---------------- */

// globalThis: mỗi route handler có thể nằm ở bundle khác nhau nhưng phải dùng chung 1 danh sách
const g = globalThis as unknown as { __bookingMockListeners?: Set<() => void> }
const listeners = (g.__bookingMockListeners ??= new Set())

export function subscribeChanges(fn: () => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** Lịch vừa đổi (đơn mới, đổi trạng thái, dời, giữ/nhả chỗ) */
export function notifyChange() {
  for (const fn of listeners) fn()
}
