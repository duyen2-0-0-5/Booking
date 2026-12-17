import { expireOverdue } from '@/lib/mock/expire'
import { handler } from '@/lib/mock/http'
import { subscribeChanges } from '@/lib/mock/journal'
import { getDb } from '@/lib/mock/store'

/** Vercel: thời gian tối đa của 1 kết nối */
export const maxDuration = 60

const TICK_MS = 5000
const MAX_LIFETIME_MS = 55_000

/**
 * GET /mock-api/events — Server-Sent Events.
 * Chỉ gửi TÍN HIỆU "lịch vừa đổi", không gửi dữ liệu đơn: mỗi client tự gọi lại API của mình,
 * nên phân quyền vẫn do các API đó quyết định và không lộ đơn của người khác.
 * Kết nối tự đóng sau ~55 giây, EventSource tự nối lại (và được xác thực lại từ đầu).
 */
export const GET = handler({ chaos: false }, ({ req, user }) => {
  const enc = new TextEncoder()
  let cleanup = () => {}
  const stream = new ReadableStream<Uint8Array>({
    start(ctrl) {
      let closed = false
      const write = (text: string) => {
        try {
          ctrl.enqueue(enc.encode(text))
        } catch {
          cleanup() // client đã ngắt: không được làm hỏng request đang ghi dữ liệu
        }
      }
      const send = (event: string) => write(`event: ${event}\ndata: ${JSON.stringify({ at: new Date().toISOString() })}\n\n`)
      const close = () => {
        if (closed) return
        cleanup()
        try {
          ctrl.close()
        } catch {
          // client đã ngắt trước
        }
      }
      const unsubscribe = subscribeChanges(() => send('change'))
      const startedAt = Date.now()
      const timer = setInterval(() => {
        const session = getDb().sessions.get(user.sid)
        if (!session || session.revoked || Date.now() - startedAt > MAX_LIFETIME_MS) return close()
        expireOverdue() // đơn quá hạn được đẩy đi ngay cả khi không ai gọi API
        write(': ping\n\n')
      }, TICK_MS)
      cleanup = () => {
        closed = true
        clearInterval(timer)
        unsubscribe()
      }
      req.signal.addEventListener('abort', close)
      write('retry: 2000\n\n')
      send('hello')
    },
    cancel: () => cleanup(),
  })
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      // no-transform: không để Next nén (nén sẽ giữ dữ liệu trong bộ đệm)
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
      Date: new Date().toUTCString(),
    },
  })
})
