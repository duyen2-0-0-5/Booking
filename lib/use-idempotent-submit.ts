'use client'

import { useCallback, useRef, useState } from 'react'
import { isApiError } from './api-types'
import { uuid } from './uuid'

/**
 * Gửi request an toàn với Idempotency-Key.
 *  - Key được sinh MỘT lần cho mỗi lần xác nhận (theo nội dung payload).
 *  - Lỗi mạng / 500 (không biết server đã xử lý hay chưa): GIỮ key => bấm "Thử lại" dùng lại key cũ,
 *    server trả đúng response lần đầu, không tạo đơn trùng.
 *  - Lỗi nghiệp vụ (409, 400, 422...) hoặc thành công: bỏ key => lần xác nhận sau là lần mới.
 *  - Chặn gửi chồng bằng ref đồng bộ (không đợi React re-render để disable nút),
 *    vì Enter 2 lần rất nhanh vẫn có thể lọt qua trước khi nút kịp disable.
 */
export function useIdempotentSubmit<P, R>(
  send: (payload: P, key: string) => Promise<R>,
  /**
   * Phần nội dung quyết định "có phải cùng một yêu cầu không". Mặc định là cả payload.
   * Bỏ ra các trường phụ có thể tự đổi giữa 2 lần gửi, và phải khớp với cách server so sánh.
   */
  identity: (payload: P) => unknown = (p) => p,
) {
  const inFlight = useRef(false)
  const keyRef = useRef<{ key: string; fingerprint: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const submit = useCallback(
    async (payload: P): Promise<{ ok: true; data: R } | { ok: false; error: unknown } | { ok: false; skipped: true }> => {
      if (inFlight.current) return { ok: false, skipped: true }
      inFlight.current = true
      setSubmitting(true)

      const fingerprint = JSON.stringify(identity(payload))
      if (!keyRef.current || keyRef.current.fingerprint !== fingerprint) {
        keyRef.current = { key: uuid(), fingerprint }
        setAttempt(0)
      } else {
        setAttempt((a) => a + 1)
      }

      try {
        const data = await send(payload, keyRef.current.key)
        keyRef.current = null
        return { ok: true, data }
      } catch (error) {
        const retriable = isApiError(error) && (error.code === 'NETWORK_ERROR' || error.code === 'INTERNAL_ERROR')
        if (!retriable) keyRef.current = null
        return { ok: false, error }
      } finally {
        inFlight.current = false
        setSubmitting(false)
      }
    },
    [send, identity],
  )

  return { submit, submitting, attempt, hasPendingKey: () => keyRef.current !== null }
}
