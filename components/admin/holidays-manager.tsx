'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Building2, CalendarOff, CalendarPlus, Trash2, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Field, Input, Select } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { api } from '@/lib/api-client'
import { cn } from '@/lib/cn'
import { applyFieldErrors, toastApiError } from '@/lib/notify'
import { HolidayInputSchema, type Holiday, type HolidayInput, type Resource } from '@/lib/schemas'
import { formatVnDay, vnDateString } from '@/lib/time'
import { useApi } from '@/lib/use-api'

export function HolidaysManager() {
  const holidays = useApi<Holiday[]>('/holidays')
  const resources = useApi<Resource[]>('/resources')
  const [deleting, setDeleting] = useState<Holiday | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const today = vnDateString()

  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<HolidayInput>({
    resolver: zodResolver(HolidayInputSchema),
    defaultValues: { date: '', resourceId: null, reason: '' },
  })

  async function onSubmit(values: HolidayInput) {
    try {
      const created = await api<Holiday>('/holidays', { method: 'POST', body: values })
      holidays.setData((prev) => [...(prev ?? []), created].sort((a, b) => a.date.localeCompare(b.date)))
      toast.success('Đã thêm ngày nghỉ', { description: formatVnDay(created.date) })
      reset({ date: '', resourceId: null, reason: '' })
    } catch (e) {
      if (!applyFieldErrors(e, setError)) toastApiError(e, 'Không thêm được ngày nghỉ')
    }
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await api(`/holidays/${deleting.id}`, { method: 'DELETE' })
      holidays.setData((prev) => (prev ?? []).filter((h) => h.id !== deleting.id))
      toast.success('Đã xoá ngày nghỉ')
      setDeleting(null)
    } catch (e) {
      toastApiError(e)
    } finally {
      setDeleteLoading(false)
    }
  }

  const resourceName = (id: number | null) => (id === null ? null : resources.data?.find((r) => r.id === id)?.name ?? `#${id}`)

  return (
    <>
      <PageHeader title="Ngày nghỉ" description="Ngày nghỉ của toàn cơ sở hoặc của từng phòng / nhân viên. Ngày nghỉ sẽ không có slot đặt lịch." />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <Card className="p-5 lg:sticky lg:top-8">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><CalendarPlus className="size-5 text-brand-600" /> Thêm ngày nghỉ</h2>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Field label="Ngày" htmlFor="hol-date" error={errors.date?.message} required>
              <Input id="hol-date" type="date" min={today} invalid={!!errors.date} {...register('date')} />
            </Field>
            <Field label="Áp dụng cho" htmlFor="hol-res" error={errors.resourceId?.message}>
              <Select id="hol-res" invalid={!!errors.resourceId} {...register('resourceId', { setValueAs: (v) => (v === '' || v === null ? null : Number(v)) })}>
                <option value="">Toàn bộ cơ sở</option>
                {resources.data?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <Field label="Lý do" htmlFor="hol-reason" error={errors.reason?.message} required>
              <Input id="hol-reason" placeholder="VD: Nghỉ lễ Quốc khánh" invalid={!!errors.reason} {...register('reason')} />
            </Field>
            <Button type="submit" className="w-full" loading={isSubmitting}>{!isSubmitting && <CalendarPlus className="size-4" />} Thêm</Button>
          </form>
        </Card>

        <Card className="overflow-hidden">
          {holidays.loading && !holidays.data ? (
            <div className="space-y-3 p-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-16" />)}</div>
          ) : holidays.error && !holidays.data ? (
            <ErrorState error={holidays.error} onRetry={() => holidays.reload()} />
          ) : !holidays.data?.length ? (
            <EmptyState icon={CalendarOff} title="Chưa có ngày nghỉ nào" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {holidays.data.map((h) => {
                const past = h.date < today
                const name = resourceName(h.resourceId)
                return (
                  <li key={h.id} className={cn('flex items-center gap-4 p-4', past && 'opacity-60')}>
                    <div className="grid w-14 shrink-0 place-items-center rounded-md bg-amber-50 py-2 text-amber-700">
                      <span className="text-lg font-bold leading-none">{h.date.slice(8, 10)}</span>
                      <span className="text-[11px] font-medium">Th{Number(h.date.slice(5, 7))}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{h.reason}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{formatVnDay(h.date)}</span>
                        {name ? <Badge tone="brand" icon={<UserRound className="size-3" />}>{name}</Badge> : <Badge tone="amber" icon={<Building2 className="size-3" />}>Toàn cơ sở</Badge>}
                        {past && <Badge tone="gray">Đã qua</Badge>}
                      </div>
                    </div>
                    <Button size="icon" variant="ghost" className="hover:bg-rose-50 hover:text-rose-600" aria-label={`Xoá ngày nghỉ ${h.date}`} onClick={() => setDeleting(h)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
      <ConfirmDialog
        open={!!deleting}
        title="Xoá ngày nghỉ?"
        message={<>Ngày <b>{deleting && formatVnDay(deleting.date)}</b> sẽ mở lại lịch đặt.</>}
        confirmText="Xoá"
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
