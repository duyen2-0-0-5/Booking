'use client'

/**
 * SlotPicker — component tái sử dụng (trang đặt lịch, modal dời lịch).
 *  - Slot đã kín / không đủ thời lượng => disable + tooltip giải thích.
 *  - Điều hướng bằng bàn phím: mũi tên, Home/End, Enter/Space.
 *  - Tự tải lại khi lịch thay đổi và khi quay lại tab (xem lib/live-updates.ts).
 *  - Giờ hiển thị theo Asia/Ho_Chi_Minh bất kể múi giờ máy.
 */
import { CalendarX2, Moon, RefreshCw, Sun, Sunrise } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ErrorState, Skeleton } from '@/components/ui/states'
import type { ApiError } from '@/lib/api-types'
import { cn } from '@/lib/cn'
import { CLOSED_REASON_LABEL, noSlotMessage, SLOT_REASON_LABEL, type DayAvailability, type Slot } from '@/lib/slots'
import { formatVnTime, vnMinuteOfDay } from '@/lib/time'
import { useLiveUpdates } from '@/lib/live-updates'
import { useApi } from '@/lib/use-api'

export type SlotPickerProps = {
  resourceId: number
  /** Ngày theo giờ VN: YYYY-MM-DD */
  date: string
  serviceIds: number[]
  /** Khi dời lịch: giờ hiện tại của chính đơn này không bị coi là kín */
  excludeBookingId?: number
  /** Giờ hiện tại của đơn đang dời: hiện nhãn riêng, không chọn lại được (nhưng không bị coi là kín) */
  current?: string
  onSelect: (slot: Slot) => void
  /** ISO start của slot đang chọn */
  selected?: string | null
  /** Các slot vừa bị người khác đặt mất (409) — đánh dấu riêng */
  lostSlots?: string[]
  /** Tăng số này để buộc tải lại */
  refreshKey?: number
  /** Tự tải lại khi lịch thay đổi + khi quay lại tab (mặc định true) */
  autoRefresh?: boolean
  onLoaded?: (day: DayAvailability) => void
  /** Không tải được giờ (đã hiện màn hình lỗi). Dùng khi nơi gọi cần xử lý thêm */
  onError?: (e: ApiError) => void
  className?: string
}

const PERIODS = [
  { key: 'morning', label: 'Buổi sáng', icon: Sunrise, test: (m: number) => m < 12 * 60 },
  { key: 'afternoon', label: 'Buổi chiều', icon: Sun, test: (m: number) => m >= 12 * 60 && m < 17 * 60 },
  { key: 'evening', label: 'Buổi tối', icon: Moon, test: (m: number) => m >= 17 * 60 },
] as const

export function SlotPicker({
  resourceId,
  date,
  serviceIds,
  excludeBookingId,
  current,
  onSelect,
  selected,
  lostSlots = [],
  refreshKey = 0,
  autoRefresh = true,
  onLoaded,
  onError,
  className,
}: SlotPickerProps) {
  const qs = new URLSearchParams({ date, serviceIds: serviceIds.join(',') })
  if (excludeBookingId) qs.set('excludeBookingId', String(excludeBookingId))
  const path = serviceIds.length ? `/resources/${resourceId}/available-slots?${qs}` : null
  const { data, error, loading, reload } = useApi<DayAvailability>(path)
  const [updatedAt, setUpdatedAt] = useState<number | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const onLoadedRef = useRef(onLoaded)
  onLoadedRef.current = onLoaded

  useEffect(() => {
    if (!data) return
    setUpdatedAt(Date.now())
    onLoadedRef.current?.(data)
  }, [data])

  const onErrorRef = useRef(onError)
  onErrorRef.current = onError
  useEffect(() => {
    if (error) onErrorRef.current?.(error)
  }, [error])

  const silentReload = useCallback(async () => {
    setRefreshing(true)
    await reload({ silent: true })
    setRefreshing(false)
  }, [reload])

  // Buộc tải lại từ bên ngoài (ví dụ sau khi nhận 409)
  const firstKey = useRef(refreshKey)
  useEffect(() => {
    if (refreshKey !== firstKey.current) void silentReload()
  }, [refreshKey, silentReload])

  useLiveUpdates(() => void silentReload(), autoRefresh)

  const slots = data?.slots ?? []
  const isCurrent = (s: Slot) => !!current && Date.parse(s.start) === Date.parse(current)
  const lostSet = useMemo(() => new Set(lostSlots.map((s) => Date.parse(s))), [lostSlots])

  /* ---------------------------- Bàn phím (roving tabindex) ---------------------------- */
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIdx = slots.findIndex((s) => s.start === selected)
  const firstAvailable = slots.findIndex((s) => s.available && !lostSet.has(Date.parse(s.start)))
  const [focusIdx, setFocusIdx] = useState(-1)
  const tabStop = focusIdx >= 0 && focusIdx < slots.length ? focusIdx : selectedIdx >= 0 ? selectedIdx : Math.max(firstAvailable, 0)

  function columnsOf(el: HTMLElement) {
    const grid = el.parentElement
    if (!grid) return 1
    return getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const cols = columnsOf(e.currentTarget)
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }
    let next: number | null = null
    if (e.key in moves) next = Math.min(slots.length - 1, Math.max(0, i + moves[e.key]))
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = slots.length - 1
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      choose(slots[i])
      return
    }
    if (next !== null) {
      e.preventDefault()
      setFocusIdx(next)
      btnRefs.current[next]?.focus()
    }
  }

  function choose(slot: Slot) {
    if (!slot.available || lostSet.has(Date.parse(slot.start)) || isCurrent(slot)) return
    onSelect(slot)
  }

  /* -------------------------------------- Render -------------------------------------- */

  // Đổi ngày/dịch vụ: dữ liệu cũ không còn đúng => hiện skeleton
  const stale = !!data && data.date !== date
  if ((loading && !data) || (loading && stale)) {
    return (
      <div className={cn('grid grid-cols-4 gap-2 sm:grid-cols-6', className)} aria-busy="true" aria-label="Đang tải khung giờ">
        {Array.from({ length: 18 }, (_, i) => <Skeleton key={i} className="h-11 rounded-md" />)}
      </div>
    )
  }
  if (error && !data) return <ErrorState className={className} error={error} onRetry={() => reload()} />
  if (!data) return null

  if (data.closed) {
    return (
      <div className={cn('flex flex-col items-center gap-2 rounded-lg border border-dashed border-slate-300 px-6 py-10 text-center', className)}>
        <CalendarX2 className="size-8 text-slate-400" />
        <p className="font-medium text-slate-700">{data.closedReason ? CLOSED_REASON_LABEL[data.closedReason] : 'Không nhận khách'}</p>
        {data.holidayReason && <p className="text-sm text-slate-500">{data.holidayReason}</p>}
        <p className="text-sm text-slate-500">Vui lòng chọn ngày khác.</p>
      </div>
    )
  }

  const availableCount = slots.filter((s) => s.available && !lostSet.has(Date.parse(s.start))).length

  return (
    <div className={className}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          Giờ làm {data.open}–{data.close}
          {data.breakStart && ` · nghỉ ${data.breakStart}–${data.breakEnd}`} · <b className="text-slate-700">{availableCount}</b> khung trống
        </span>
        <button
          type="button"
          onClick={() => void silentReload()}
          className="inline-flex h-11 items-center gap-1.5 rounded-md px-2 sm:h-8 font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          aria-label="Tải lại khung giờ"
        >
          <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} />
          {updatedAt ? `Cập nhật ${new Date(updatedAt).toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` : 'Tải lại'}
        </button>
      </div>

      {availableCount === 0 && (
        <p className="mb-3 rounded-md bg-amber-50 p-3 text-sm text-amber-800">{noSlotMessage(slots)}</p>
      )}

      <div role="listbox" aria-label="Chọn giờ bắt đầu (giờ Việt Nam)" className="space-y-5">
        {PERIODS.map((p) => {
          const items = slots.map((s, i) => ({ s, i })).filter(({ s }) => p.test(vnMinuteOfDay(s.start)))
          if (!items.length) return null
          const Icon = p.icon
          return (
            <div key={p.key} role="group" aria-label={p.label}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Icon className="size-3.5" /> {p.label}
              </p>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 xl:grid-cols-8">
                {items.map(({ s, i }) => {
                  const time = formatVnTime(s.start)
                  const isSelected = s.start === selected
                  // Slot vừa mất (409) bị khoá NGAY, không chờ tải lại xong
                  const lost = lostSet.has(Date.parse(s.start))
                  const mine = isCurrent(s)
                  const available = s.available && !lost && !mine
                  const reason = mine ? 'Giờ hiện tại của đơn' : lost ? 'Vừa có người đặt mất' : s.reason ? SLOT_REASON_LABEL[s.reason] : ''
                  return (
                    <button
                      key={s.start}
                      ref={(el) => {
                        btnRefs.current[i] = el
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={!available}
                      aria-label={`${time}, ${available ? 'còn trống' : reason}`}
                      tabIndex={i === tabStop ? 0 : -1}
                      onClick={() => choose(s)}
                      onKeyDown={(e) => onKeyDown(e, i)}
                      onFocus={() => setFocusIdx(i)}
                      className={cn(
                        'group relative h-11 rounded-md border text-sm font-semibold tabular-nums transition',
                        available && !isSelected && 'border-slate-200 bg-white text-slate-800 hover:border-brand-400 hover:bg-brand-50 hover:text-brand-700',
                        isSelected && 'border-brand-600 bg-brand-600 text-white',
                        !available && !lost && !mine && 'cursor-not-allowed border-transparent bg-slate-100 text-slate-400 line-through decoration-slate-300',
                        mine && 'cursor-default border-brand-300 bg-brand-50 text-brand-700',
                        lost && !mine && 'cursor-not-allowed border-rose-200 bg-rose-50 text-rose-400 line-through',
                      )}
                    >
                      {time}
                      {!available && (
                        <span
                          role="tooltip"
                          className="pointer-events-none absolute hidden bottom-full left-1/2 z-20 mb-2 w-max max-w-44 -translate-x-1/2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white no-underline shadow-md group-hover:block group-focus-visible:block"
                        >
                          {reason}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500" aria-hidden>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-slate-300 bg-white" /> Còn trống</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-brand-600" /> Đang chọn</span>
        <span className="flex items-center gap-1.5"><span className="size-3 rounded bg-slate-200" /> Không khả dụng</span>
        {lostSlots.length > 0 && <span className="flex items-center gap-1.5"><span className="size-3 rounded border border-rose-200 bg-rose-50" /> Vừa bị đặt mất</span>}
      </div>
    </div>
  )
}
