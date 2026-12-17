'use client'

import { AlertTriangle, ArrowLeft, ArrowRight, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { api } from '@/lib/api-client'
import { isApiError, type ApiError } from '@/lib/api-types'
import { formatDuration, formatVnd } from '@/lib/format'
import { toastApiError } from '@/lib/notify'
import { CreateBookingSchema, MAX_SERVICES, type Booking, type CreateBookingInput, type Holiday, type Resource, type Service } from '@/lib/schemas'
import { summarizeServices, type Slot } from '@/lib/slots'
import { addDays, formatVnTime, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'
import { useBookingParams } from '@/lib/use-booking-params'
import { useHold } from '@/lib/use-hold'
import { useIdempotentSubmit } from '@/lib/use-idempotent-submit'
import { BookingSuccess } from './booking-success'
import { BookingSummary } from './booking-summary'
import { DateStrip, MAX_DAYS_AHEAD } from './date-strip'
import { SlotPicker } from './slot-picker'
import { StepResource } from './step-resource'
import { StepServices } from './step-services'
import { Stepper } from './stepper'

/** Dữ liệu lần đầu lấy ở Server Component. null = server không lấy được, client tự tải. */
export type WizardInitial = { services: Service[] | null; resources: Resource[] | null; holidays: Holiday[] | null }

/** Server cũng bỏ qua holdId khi so sánh: hết giờ giữ chỗ rồi "Thử lại" vẫn là cùng một yêu cầu */
const bookingIdentity = ({ resourceId, serviceIds, startAt, note }: CreateBookingInput) => ({ resourceId, serviceIds, startAt, note })

export function BookingWizard({ initial }: { initial: WizardInitial }) {
  const { params, update, reset } = useBookingParams()
  const services = useApi<Service[]>('/services?active=true', initial.services)
  const resources = useApi<Resource[]>('/resources?active=true', initial.resources)
  const holidays = useApi<Holiday[]>('/holidays', initial.holidays)

  const [slot, setSlot] = useState<Slot | null>(null)
  const [lostSlots, setLostSlots] = useState<string[]>([])
  const [conflict, setConflict] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string>()
  const [retrying, setRetrying] = useState(false)
  const [success, setSuccess] = useState<Booking | null>(null)
  const pickerRef = useRef<HTMLDivElement>(null)

  const today = vnDateString()
  const date = params.date && params.date >= today && params.date <= addDays(today, MAX_DAYS_AHEAD) ? params.date : today
  const selectedServices = useMemo(() => (services.data ?? []).filter((s) => params.serviceIds.includes(s.id)), [services.data, params.serviceIds])
  const total = summarizeServices(selectedServices)
  const resource = resources.data?.find((r) => r.id === params.resourceId)

  // URL có id không tồn tại / đã ngừng => loại bỏ
  useEffect(() => {
    if (!services.data) return
    const valid = params.serviceIds.filter((id) => services.data!.some((s) => s.id === id))
    if (valid.length !== params.serviceIds.length) {
      update({ serviceIds: valid, step: valid.length ? params.step : 1 })
      toast.info('Một số dịch vụ không còn khả dụng và đã được bỏ chọn')
    }
  }, [services.data, params.serviceIds, params.step, update])
  useEffect(() => {
    if (resources.data && params.resourceId && !resources.data.some((r) => r.id === params.resourceId)) {
      update({ resourceId: null, step: 2 })
    }
  }, [resources.data, params.resourceId, update])

  const { hold, holding, remainingSec, acquire, release, forget } = useHold(() => {
    // Đang gửi / chờ "Thử lại": đơn có thể đã được tạo, phải giữ nguyên giờ để gửi lại đúng key cũ
    if (submitting || retrying) return
    toast.warning('Đã hết 5 phút giữ chỗ', { description: 'Vui lòng chọn lại giờ.' })
    setSlot(null)
    setRefreshKey((k) => k + 1)
    pickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })

  // Đổi dịch vụ / nhân viên / ngày => bỏ giờ đã chọn
  const selectionKey = `${params.serviceIds.join(',')}|${params.resourceId}|${date}`
  useEffect(() => {
    setSlot(null)
    setConflict(null)
    setLostSlots([])
    setRetrying(false)
    release()
  }, [selectionKey, release])

  /** 409: slot vừa bị người khác đặt. Giữ nguyên dịch vụ + nhân viên, đánh dấu slot mất, tải lại slot. */
  const handleTaken = useCallback(
    (start: string) => {
      setLostSlots((p) => [...new Set([...p, start])])
      setConflict(start)
      setSlot(null)
      setRetrying(false)
      release()
      setRefreshKey((k) => k + 1)
      toast.error(`Khung ${formatVnTime(start)} vừa có người đặt`, { description: 'Vui lòng chọn giờ khác. Dịch vụ và nhân viên của bạn vẫn được giữ nguyên.' })
      pickerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    },
    [release],
  )

  /** Admin vừa tắt/xoá dịch vụ hoặc nhân viên đang chọn: tải lại danh sách, các effect ở trên tự bỏ lựa chọn đó */
  function dropUnavailable(e: ApiError): boolean {
    const { serviceIds, resourceId } = e.fieldErrors
    if (serviceIds) void services.reload({ silent: true })
    if (resourceId) void resources.reload({ silent: true })
    return !!(serviceIds || resourceId)
  }

  async function selectSlot(s: Slot) {
    if (!params.resourceId) return
    setSlot(s)
    setConflict(null)
    setRetrying(false)
    try {
      await acquire({ resourceId: params.resourceId, serviceIds: params.serviceIds, startAt: s.start })
    } catch (e) {
      if (isApiError(e, 'BOOKING_SLOT_TAKEN')) handleTaken(s.start)
      else if (isApiError(e, 'VALIDATION_ERROR')) {
        setSlot(null)
        if (dropUnavailable(e)) return
        setRefreshKey((k) => k + 1)
        toast.error('Khung giờ không còn hợp lệ', { description: 'Danh sách giờ đã được tải lại.' })
      } else {
        toastApiError(e, 'Chưa giữ được chỗ')
        toast.info('Bạn vẫn có thể xác nhận đặt ngay, nhưng slot chưa được giữ.')
      }
    }
  }

  const send = useCallback(
    (payload: CreateBookingInput, key: string) => api<Booking>('/bookings', { method: 'POST', body: payload, headers: { 'Idempotency-Key': key } }),
    [],
  )
  const { submit, submitting } = useIdempotentSubmit(send, bookingIdentity)

  async function onConfirm(e: FormEvent) {
    e.preventDefault()
    // Đang giữ chỗ thì chờ xong đã: đặt xen giữa khiến request giữ chỗ tới sau bị chính đơn này chặn (409 giả)
    if (!slot || !params.resourceId || holding) return
    const n = CreateBookingSchema.shape.note.safeParse(note)
    if (!n.success) {
      setNoteError(n.error.issues[0]?.message)
      return
    }
    setNoteError(undefined)
    const payload: CreateBookingInput = { resourceId: params.resourceId, serviceIds: params.serviceIds, startAt: slot.start, note: n.data, holdId: hold?.id }
    const r = await submit(payload)
    if ('skipped' in r) return // đang gửi rồi: bỏ qua lần bấm/Enter thứ 2
    if (r.ok) {
      forget()
      setRetrying(false)
      setSuccess(r.data)
      toast.success('Đặt lịch thành công', { description: `Mã đơn ${r.data.code}` })
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    const err = r.error
    if (isApiError(err, 'BOOKING_SLOT_TAKEN')) return handleTaken(slot.start)
    if (isApiError(err, 'NETWORK_ERROR') || isApiError(err, 'INTERNAL_ERROR')) {
      setRetrying(true)
      toast.error('Gửi chưa thành công', { description: 'Bấm "Thử lại": hệ thống dùng lại mã yêu cầu cũ nên không tạo đơn trùng.' })
      return
    }
    if (isApiError(err, 'VALIDATION_ERROR')) {
      if (err.fieldErrors.note) setNoteError(err.fieldErrors.note)
      if (dropUnavailable(err)) {
        setSlot(null)
        return
      }
      if (err.fieldErrors.startAt) {
        setSlot(null)
        setRefreshKey((k) => k + 1)
      }
    }
    toastApiError(err, 'Không đặt được lịch')
  }

  function toggleService(id: number) {
    if (!params.serviceIds.includes(id) && params.serviceIds.length >= MAX_SERVICES) {
      toast.info(`Mỗi đơn chọn tối đa ${MAX_SERVICES} dịch vụ`, { id: 'max-services' })
      return
    }
    const next = params.serviceIds.includes(id) ? params.serviceIds.filter((x) => x !== id) : [...params.serviceIds, id]
    update({ serviceIds: next })
  }

  if (success) {
    return (
      <BookingSuccess
        booking={success}
        onNew={() => {
          setSuccess(null)
          setNote('')
          reset()
        }}
      />
    )
  }

  const maxReachable = !params.serviceIds.length ? 1 : !params.resourceId ? 2 : 3
  const canNext = params.step === 1 ? params.serviceIds.length > 0 : params.step === 2 ? !!params.resourceId : false

  return (
    <div className="pb-28 lg:pb-0">
      <div className="mb-6">
        <Stepper step={params.step} maxReachable={maxReachable} onJump={(s) => update({ step: s }, { push: true })} />
      </div>

      {params.step === 1 && (
        <StepServices services={services.data} loading={services.loading} error={services.error} onRetry={() => services.reload()} selected={params.serviceIds} onToggle={toggleService} />
      )}

      {params.step === 2 && (
        <StepResource
          resources={resources.data}
          loading={resources.loading}
          error={resources.error}
          onRetry={() => resources.reload()}
          selected={params.resourceId}
          onSelect={(id) => update({ resourceId: id, step: 3, date }, { push: true })}
        />
      )}

      {params.step === 3 && params.resourceId && (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
          <Card className="min-w-0 scroll-mt-20 p-4 sm:p-5" ref={pickerRef}>
            <h2 className="mb-3 font-semibold">Chọn ngày</h2>
            <DateStrip value={date} onChange={(d) => update({ date: d })} resource={resource} holidays={holidays.data} />
            <h2 className="mb-3 mt-6 font-semibold">Chọn giờ bắt đầu</h2>
            {conflict && (
              <div role="alert" className="mb-4 flex items-start gap-3 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <p className="flex-1">
                  Rất tiếc, khung <b>{formatVnTime(conflict)}</b> vừa có người khác đặt. Danh sách giờ đã được cập nhật — mời bạn chọn giờ khác.
                </p>
                <button type="button" onClick={() => setConflict(null)} aria-label="Ẩn thông báo" className="-my-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-md hover:bg-rose-100"><X className="size-4" /></button>
              </div>
            )}
            <SlotPicker
              resourceId={params.resourceId}
              date={date}
              serviceIds={params.serviceIds}
              selected={slot?.start}
              lostSlots={lostSlots}
              refreshKey={refreshKey}
              onSelect={selectSlot}
              onError={dropUnavailable}
              onLoaded={(day) => {
                // Slot đang chọn vừa bị người khác lấy mất trong lúc tự tải lại.
                // Trừ khi đang gửi / chờ thử lại: slot "đã kín" có thể do chính đơn của mình vừa tạo.
                if (slot && !hold && !submitting && !retrying && day.slots.some((s) => s.start === slot.start && s.reason === 'TAKEN')) handleTaken(slot.start)
              }}
            />
          </Card>
          <BookingSummary
            services={selectedServices}
            resource={resource}
            date={date}
            slot={slot}
            total={total}
            note={note}
            noteError={noteError}
            onNoteChange={setNote}
            holdRemainingSec={hold ? remainingSec : null}
            holding={holding}
            submitting={submitting}
            retrying={retrying}
            onSubmit={onConfirm}
          />
        </div>
      )}

      {/* Thanh điều hướng bước 1–2: dính đáy trên mobile */}
      {params.step < 3 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:mt-6 lg:rounded-lg lg:border lg:px-5">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <div className="min-w-0 text-sm">
              {params.serviceIds.length ? (
                <>
                  <p className="truncate text-slate-500">{params.serviceIds.length} dịch vụ · {formatDuration(total.durationMin)}</p>
                  <p className="text-lg font-bold text-brand-700 tabular-nums">{formatVnd(total.price)}</p>
                </>
              ) : (
                <p className="text-slate-500">Chọn ít nhất 1 dịch vụ</p>
              )}
            </div>
            <div className="flex gap-2">
              {params.step > 1 && (
                <Button variant="outline" onClick={() => update({ step: 1 }, { push: true })} aria-label="Quay lại">
                  <ArrowLeft className="size-4" /> <span className="hidden sm:inline">Quay lại</span>
                </Button>
              )}
              {params.step === 1 && (
                <Button disabled={!canNext} onClick={() => update({ step: 2 }, { push: true })}>
                  Tiếp tục <ArrowRight className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
      {params.step === 3 && (
        <div className="mt-6">
          <Button variant="ghost" onClick={() => update({ step: 2 }, { push: true })}><ArrowLeft className="size-4" /> Đổi nhân viên / phòng</Button>
        </div>
      )}
    </div>
  )
}
