'use client'

/**
 * Đồng hồ theo GIỜ SERVER. Giờ máy người dùng có thể sai (hoặc cố tình chỉnh), nên mọi so sánh
 * "còn dưới 2 tiếng" đều dùng serverNow(), không dùng Date.now().
 * Độ lệch được tính lại từ header `Date` của MỌI response (gọi trong api-client).
 */
import { useEffect, useState } from 'react'

let offsetMs = 0
const listeners = new Set<() => void>()

export function recordServerDate(header: string | null) {
  const t = header ? Date.parse(header) : NaN
  if (Number.isNaN(t)) return
  // Header Date chỉ chính xác tới giây (bị cắt phần lẻ) => cộng nửa giây cho sai số trung bình về 0
  const next = t + 500 - Date.now()
  const jumped = Math.abs(next - offsetMs) > 1000
  offsetMs = next
  // Độ lệch đổi nhiều (response đầu tiên, hoặc người dùng vừa chỉnh giờ máy) => báo ngay,
  // không để UI hiển thị theo giờ sai cho tới nhịp đếm kế tiếp
  if (jumped) listeners.forEach((fn) => fn())
}

export const serverNow = () => Date.now() + offsetMs

/** Giờ server, tự cập nhật mỗi giây => nút tự khoá đúng lúc, không cần F5 */
export function useServerNow(intervalMs = 1000): number {
  const [now, setNow] = useState(serverNow)
  useEffect(() => {
    const tick = () => setNow(serverNow())
    tick()
    listeners.add(tick)
    const t = setInterval(tick, intervalMs)
    return () => {
      listeners.delete(tick)
      clearInterval(t)
    }
  }, [intervalMs])
  return now
}
