'use client'

/**
 * Cập nhật thời gian thực: báo cho component biết "lịch vừa đổi, hãy tải lại".
 *
 *  - SSE (`GET /events`): server báo ngay khi có thay đổi. Mỗi tab chỉ mở 1 kết nối dùng chung.
 *  - Polling 15 giây: tự động thay thế khi SSE không nối được, hoặc bật hẳn bằng NEXT_PUBLIC_REALTIME=polling.
 *  - Tab bị ẩn: dừng cả hai. Quay lại tab: tải lại ngay rồi chạy tiếp.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { API_BASE } from './api-client'
import { recordServerDate } from './server-clock'

export const POLL_MS = 15_000
const USE_SSE = process.env.NEXT_PUBLIC_REALTIME !== 'polling'

export type LiveMode = 'sse' | 'polling' | 'off'

const subscribers = new Set<() => void>()
const modeListeners = new Set<() => void>()
let mode: LiveMode = 'off'
let source: EventSource | null = null
let pollTimer: ReturnType<typeof setInterval> | null = null
let emitTimer: ReturnType<typeof setTimeout> | null = null
let connectedBefore = false

function setMode(m: LiveMode) {
  if (m === mode) return
  mode = m
  modeListeners.forEach((fn) => fn())
}

/** Nhiều thay đổi dồn dập (hoặc focus + visibilitychange cùng lúc) chỉ tải lại 1 lần */
function emit() {
  emitTimer ??= setTimeout(() => {
    emitTimer = null
    subscribers.forEach((fn) => fn())
  }, 150)
}

function startPolling() {
  setMode('polling')
  pollTimer ??= setInterval(() => {
    emit()
    // Lần tải lại ở trên sẽ refresh token nếu đã hết hạn => lần nối sau có cookie mới
    if (USE_SSE && !source) connect()
  }, POLL_MS)
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer)
  pollTimer = null
}

function connect() {
  const es = new EventSource(`${API_BASE}/events`, { withCredentials: true })
  source = es
  es.addEventListener('hello', (e) => {
    recordServerDate(JSON.parse(e.data).at)
    stopPolling()
    setMode('sse')
    // Nối lại: có thể đã lỡ thay đổi trong lúc đứt kết nối
    if (connectedBefore) emit()
    connectedBefore = true
  })
  es.addEventListener('change', (e) => {
    recordServerDate(JSON.parse(e.data).at)
    emit()
  })
  es.onerror = () => {
    // CONNECTING: trình duyệt tự nối lại. CLOSED: server từ chối (vd. 401 token hết hạn) => polling, thử lại sau.
    if (es.readyState !== EventSource.CLOSED) return
    if (source === es) source = null
    if (subscribers.size && document.visibilityState === 'visible') startPolling()
  }
}

function start() {
  if (document.visibilityState !== 'visible' || source || pollTimer) return
  if (USE_SSE && typeof EventSource !== 'undefined') connect()
  else startPolling()
}

function stop() {
  source?.close()
  source = null
  stopPolling()
  setMode('off')
}

function onVisibility() {
  if (document.visibilityState === 'visible') {
    emit()
    start()
  } else stop()
}

function subscribe(fn: () => void) {
  subscribers.add(fn)
  if (subscribers.size === 1) {
    connectedBefore = false
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', emit)
    start()
  }
  return () => {
    subscribers.delete(fn)
    if (subscribers.size) return
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('focus', emit)
    stop()
  }
}

/** Gọi `onChange` mỗi khi lịch thay đổi (hoặc mỗi 15 giây nếu đang polling) */
export function useLiveUpdates(onChange: () => void, enabled = true) {
  const ref = useRef(onChange)
  ref.current = onChange
  useEffect(() => (enabled ? subscribe(() => ref.current()) : undefined), [enabled])
}

export function useLiveMode(): LiveMode {
  return useSyncExternalStore(
    (fn) => {
      modeListeners.add(fn)
      return () => modeListeners.delete(fn)
    },
    () => mode,
    () => 'off',
  )
}
