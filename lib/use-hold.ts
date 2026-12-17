'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api-client'
import type { Hold, HoldInput } from './schemas'

const drop = (id: string, keepalive?: boolean) => void api(`/bookings/hold/${id}`, { method: 'DELETE', keepalive }).catch(() => {})

/**
 * Giữ chỗ tạm 5 phút (Nâng cao Ngày 2).
 * Đếm ngược dựa trên `ttlSec` do server trả về + đồng hồ đơn điệu của trình duyệt
 * (không dùng expiresAt so với giờ máy, vì giờ máy có thể sai).
 */
export function useHold(onExpire: () => void) {
  const [hold, setHold] = useState<(Hold & { deadline: number }) | null>(null)
  const [remainingSec, setRemainingSec] = useState(0)
  const holdRef = useRef<Hold | null>(null)
  const onExpireRef = useRef(onExpire)
  const seq = useRef(0)
  /** Request giữ chỗ gần nhất: gửi lần lượt, không song song */
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const [holding, setHolding] = useState(false)
  onExpireRef.current = onExpire

  const release = useCallback((opts?: { keepalive?: boolean }) => {
    seq.current++
    const h = holdRef.current
    holdRef.current = null
    setHold(null)
    setHolding(false)
    if (h) drop(h.id, opts?.keepalive)
  }, [])

  /**
   * Giữ slot mới (server tự nhả slot cũ). Ném ApiError nếu thất bại (ví dụ 409).
   * Trả null nếu trong lúc chờ người dùng đã chọn slot khác, đổi ngày hoặc rời trang.
   *
   * Các lần gọi xếp hàng: gửi song song thì request của slot bấm TRƯỚC có thể tới server SAU,
   * khi đó server giữ nhầm slot cũ còn màn hình báo đang giữ slot mới.
   */
  const acquire = useCallback((input: HoldInput): Promise<Hold | null> => {
    const my = ++seq.current
    const stale = () => my !== seq.current
    holdRef.current = null
    setHold(null)
    setHolding(true)
    const run = async () => {
      if (stale()) return null
      try {
        const h = await api<Hold>('/bookings/hold', { method: 'POST', body: input })
        if (stale()) {
          drop(h.id) // không ai dùng nữa: nhả ngay, đừng để slot bị khoá oan 5 phút
          return null
        }
        holdRef.current = h
        setHold({ ...h, deadline: performance.now() + h.ttlSec * 1000 })
        setRemainingSec(h.ttlSec)
        return h
      } catch (e) {
        if (stale()) return null
        throw e
      } finally {
        if (!stale()) setHolding(false)
      }
    }
    const result = queue.current.then(run)
    queue.current = result.catch(() => {})
    return result
  }, [])

  /** Đơn đã tạo thành công => server tự xoá giữ chỗ, client chỉ cần quên nó */
  const forget = useCallback(() => {
    holdRef.current = null
    setHold(null)
  }, [])

  useEffect(() => {
    if (!hold) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((hold.deadline - performance.now()) / 1000))
      setRemainingSec(left)
      if (left <= 0) {
        holdRef.current = null
        setHold(null)
        onExpireRef.current()
      }
    }
    tick()
    const t = setInterval(tick, 250)
    return () => clearInterval(t)
  }, [hold])

  // Rời trang => nhả chỗ
  useEffect(() => {
    const onUnload = () => release({ keepalive: true })
    window.addEventListener('pagehide', onUnload)
    return () => {
      window.removeEventListener('pagehide', onUnload)
      release({ keepalive: true })
    }
  }, [release])

  return { hold, holding, remainingSec, acquire, release, forget }
}
