'use client'

import { AlertTriangle, ArrowRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { api } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { toastApiError } from '@/lib/notify'
import type { Booking, Holiday, Resource } from '@/lib/schemas'
import type { Slot } from '@/lib/slots'
import { formatVnDay, formatVnTime, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { DateStrip } from './date-strip'
import { SlotPicker } from './slot-picker'

type Props = {
  booking: Booking | null
  onClose: () => void
  onUpdate: (b: Booking) => void
  /** Từ useBookingActions: xung đột version / sai trạng thái / quá hạn 2 tiếng */
  handleError: (e: unknown, b: Booking) => Promise<boolean>
}

export function RescheduleModal({ booking, ...rest }: Props) {
  // key: mỗi đơn (và mỗi version) là một phiên chọn giờ mới
  return booking ? <Content key={`${booking.id}-${booking.version}`} booking={booking} {...rest} /> : null
}

function TimeBox({ label, iso, tone }: { label: string; iso?: string; tone: 'old' | 'new' }) {
  return (
    <div className={`min-w-0 flex-1 rounded-md border p-3 ${tone === 'new' && iso ? 'border-brand-300 bg-brand-50' : 'border-slate-200'}`}>
      <p className="text-xs text-slate-500">{label}</p>
      {iso ? (
        <>
          <p className={`font-semibold tabular-nums ${tone === 'new' ? 'text-brand-700' : ''}`}>{formatVnTime(iso)}</p>
          <p className="truncate text-xs text-slate-600">{formatVnDay(vnDateString(iso))}</p>
        </>
      ) : (
        <p className="py-1.5 text-sm text-slate-500">Chưa chọn</p>
      )}
    </div>
  )
}

function Content({ booking, onClose, onUpdate, handleError }: Props & { booking: Booking }) {
  const today = vnDateString()
  const bookingDay = vnDateString(booking.startAt)
  const [date, setDate] = useState(bookingDay < today ? today : bookingDay)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [lost, setLost] = useState<string[]>([])
  const [refreshKey, setRefreshKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const inFlight = useRef(false)
  const resource = useApi<Resource>(`/resources/${booking.resourceId}`)
  const holidays = useApi<Holiday[]>('/holidays')

  useEffect(() => setSlot(null), [date])

  async function confirm() {
    if (!slot || inFlight.current) return
    inFlight.current = true
    setSubmitting(true)
    try {
      const updated = await api<Booking>(`/bookings/${booking.id}/reschedule`, { method: 'POST', body: { startAt: slot.start, version: booking.version } })
      toast.success('Đã dời lịch', { description: `${booking.code}: ${formatVnTime(updated.startAt)}, ${formatVnDay(vnDateString(updated.startAt))}` })
      onUpdate(updated)
      onClose()
    } catch (e) {
      if (isApiError(e, 'BOOKING_SLOT_TAKEN')) {
        setLost((p) => [...p, slot.start])
        setSlot(null)
        setRefreshKey((k) => k + 1)
        toast.error(`Khung ${formatVnTime(slot.start)} vừa có người đặt`, { description: 'Mời bạn chọn giờ khác. Lịch cũ vẫn được giữ.' })
      } else if (await handleError(e, booking)) {
        onClose()
      } else if (isApiError(e, 'VALIDATION_ERROR')) {
        setSlot(null)
        setRefreshKey((k) => k + 1)
        toast.error(e.fieldErrors.startAt ?? 'Giờ mới không hợp lệ')
      } else {
        toastApiError(e, 'Không dời được lịch')
      }
    } finally {
      inFlight.current = false
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={submitting}
      size="lg"
      title={`Dời lịch ${booking.code}`}
      description={`${booking.services.map((s) => s.name).join(', ')} · ${booking.resourceName}`}
      footer={
        <div className="flex w-full flex-col gap-3">
          <div className="flex items-center gap-2" aria-live="polite">
            <TimeBox label="Giờ cũ" iso={booking.startAt} tone="old" />
            <ArrowRight className="size-4 shrink-0 text-slate-400" aria-hidden />
            <TimeBox label="Giờ mới" iso={slot?.start} tone="new" />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={submitting}>Đóng</Button>
            <Button onClick={confirm} disabled={!slot} loading={submitting}>Xác nhận dời lịch</Button>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <DateStrip value={date} onChange={setDate} resource={resource.data} holidays={holidays.data} />
        {lost.length > 0 && !slot && (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" /> Giờ bạn chọn vừa có người đặt. Mời chọn giờ khác.
          </p>
        )}
        <SlotPicker
          resourceId={booking.resourceId}
          date={date}
          serviceIds={booking.services.map((s) => s.id)}
          excludeBookingId={booking.id}
          current={booking.startAt}
          selected={slot?.start}
          lostSlots={lost}
          refreshKey={refreshKey}
          onSelect={setSlot}
        />
      </div>
    </Modal>
  )
}
