import { nextStatus } from '@/lib/booking-state'
import { addLog, notifyChange, SYSTEM_ACTOR, touch } from './journal'
import { getDb } from './store'

/**
 * Tự huỷ đơn PENDING quá hạn và nhả giữ chỗ hết giờ.
 * Kiểm tra LƯỜI: chạy ở mỗi request (handler) và mỗi nhịp của kết nối SSE, nên không cần setInterval toàn cục.
 * Đồng bộ hoàn toàn => an toàn khi gọi ngay trước đoạn "kiểm tra rồi ghi".
 */
export function expireOverdue(now = Date.now()) {
  const db = getDb()
  const limit = now - db.config.pendingTtlSec * 1000
  for (const b of db.bookings) {
    if (b.status !== 'PENDING' || Date.parse(b.createdAt) > limit) continue
    const from = b.status
    b.status = nextStatus(from, 'EXPIRE')!
    touch(b)
    addLog(b, SYSTEM_ACTOR, { action: 'EXPIRE', from, reason: 'Quá hạn xác nhận' })
  }
  let released = false
  for (const [id, h] of db.holds) {
    if (h.expiresAt > now) continue
    db.holds.delete(id)
    released = true
  }
  if (released) notifyChange()
}
