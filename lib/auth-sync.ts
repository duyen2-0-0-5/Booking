/**
 * Đồng bộ trạng thái đăng nhập giữa nhiều tab bằng BroadcastChannel.
 * Đăng xuất ở tab A => tab B cũng đăng xuất.
 */
export type AuthMessage =
  | { type: 'logout'; reason?: string }
  | { type: 'login'; userId: number }
  | { type: 'refreshed'; at: number }

const CHANNEL = 'booking-auth'
let channel: BroadcastChannel | null = null

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null
  channel ??= new BroadcastChannel(CHANNEL)
  return channel
}

export function broadcastAuth(msg: AuthMessage) {
  getChannel()?.postMessage(msg)
}

export function onAuthMessage(cb: (msg: AuthMessage) => void): () => void {
  const ch = getChannel()
  if (!ch) return () => {}
  const listener = (e: MessageEvent<AuthMessage>) => cb(e.data)
  ch.addEventListener('message', listener)
  return () => ch.removeEventListener('message', listener)
}
