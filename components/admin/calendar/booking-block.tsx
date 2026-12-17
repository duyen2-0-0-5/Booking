'use client'

import { useEffect, useRef, type CSSProperties, type PointerEvent } from 'react'
import { STATUS_META } from '@/components/booking/status-badge'
import { cn } from '@/lib/cn'
import type { Booking, BookingStatus } from '@/lib/schemas'
import { formatVnTime, minToHhmm } from '@/lib/time'

export const BLOCK_TONE: Record<BookingStatus, string> = {
  PENDING: 'border-amber-300 bg-amber-100 text-amber-900',
  CONFIRMED: 'border-brand-300 bg-brand-100 text-brand-900',
  COMPLETED: 'border-emerald-300 bg-emerald-100 text-emerald-900',
  CANCELLED: 'border-rose-200 bg-rose-50 text-rose-800',
  NO_SHOW: 'border-slate-300 bg-slate-200 text-slate-700',
  EXPIRED: 'border-dashed border-zinc-400 bg-white text-zinc-600',
}

/** Di chuột quá ngưỡng này mới tính là kéo, dưới ngưỡng là bấm */
const DRAG_THRESHOLD_PX = 5

type Props = {
  booking: Booking
  style: CSSProperties
  /** Phút bắt đầu đang kéo tới; null = không kéo */
  dragStart: number | null
  invalid: boolean
  busy: boolean
  draggable: boolean
  onOpen: () => void
  /** Quãng kéo tính theo tỷ lệ chiều rộng của hàng (0..1), đã bù phần cuộn ngang */
  onDrag: (fraction: number) => void
  onDrop: () => void
  onCancelDrag: () => void
}

/**
 * Khối đơn. Bấm: mở chi tiết. Kéo ngang (chuột/bút): dời giờ.
 * Cảm ứng không kéo được vì trùng với thao tác cuộn lịch; dùng nút Dời trong chi tiết đơn.
 */
export function BookingBlock({ booking: b, style, dragStart, invalid, busy, draggable, onOpen, onDrag, onDrop, onCancelDrag }: Props) {
  const grab = useRef<{ x: number; track: Element; left: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  const dragging = dragStart !== null
  const { icon: Icon, label } = STATUS_META[b.status]
  const ended = b.status === 'CANCELLED' || b.status === 'EXPIRED'

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    suppressClick.current = false
    if (!draggable || busy || e.button !== 0 || e.pointerType === 'touch') return
    const track = e.currentTarget.closest('[data-track]')!
    grab.current = { x: e.clientX, track, left: track.getBoundingClientRect().left, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: PointerEvent) => {
    const g = grab.current
    if (!g) return
    const rect = g.track.getBoundingClientRect()
    const delta = e.clientX - g.x + (g.left - rect.left)
    if (!g.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return
    g.moved = true
    suppressClick.current = true
    onDrag(delta / rect.width)
  }
  const end = (drop: boolean) => {
    const moved = grab.current?.moved
    grab.current = null
    if (moved) (drop ? onDrop : onCancelDrag)()
  }

  const endRef = useRef(end)
  endRef.current = end
  useEffect(() => {
    if (!dragging) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && endRef.current(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dragging])

  const start = dragging ? minToHhmm(dragStart) : formatVnTime(b.startAt)
  const finish = dragging ? minToHhmm(dragStart + b.totalDurationMin) : formatVnTime(b.endAt)
  return (
    <button
      type="button"
      data-booking={b.code}
      data-status={b.status}
      aria-label={`${b.code}, ${b.customerName}, ${start} đến ${finish}, ${label}`}
      aria-busy={busy}
      title={`${b.code} · ${b.customerName}\n${start} – ${finish}\n${b.services.map((s) => s.name).join(', ')}\n${label}`}
      onClick={() => !suppressClick.current && onOpen()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      style={style}
      className={cn(
        'absolute h-11 select-none overflow-hidden rounded border px-1.5 text-left text-xs leading-4',
        BLOCK_TONE[b.status],
        draggable && 'cursor-grab',
        dragging ? 'z-20 cursor-grabbing ring-2 ring-brand-600' : 'z-10 transition-[left] duration-200 hover:brightness-95',
        dragging && invalid && 'border-rose-600 bg-rose-100 text-rose-900 ring-rose-600',
        busy && 'opacity-60',
      )}
    >
      <span className="flex items-center gap-1 font-medium"><Icon className="size-3 shrink-0" aria-hidden /><span className={cn('truncate', ended && 'line-through')}>{b.customerName}</span></span>
      <span className="block truncate tabular-nums">{start}{dragging && ` – ${finish}`}<span className="opacity-80"> {!dragging && b.services.map((s) => s.name).join(', ')}</span></span>
    </button>
  )
}
