'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Coffee, Copy, Save, Undo2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { useForm, type FieldErrors } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { ErrorState, Skeleton } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { cn } from '@/lib/cn'
import { applyFieldErrors, toastApiError } from '@/lib/notify'
import { WorkingHoursSchema, type Resource, type WorkingHoursInput } from '@/lib/schemas'
import { WEEKDAY_LABELS } from '@/lib/time'
import { useApi } from '@/lib/use-api'

/** Hiển thị Thứ 2 -> Chủ nhật */
const ORDER = [1, 2, 3, 4, 5, 6, 0]

function rowError(errors: FieldErrors<WorkingHoursInput>, i: number) {
  const e = errors.days?.[i]
  return e?.start?.message || e?.end?.message || e?.breakStart?.message || e?.breakEnd?.message
}

export function WorkingHoursEditor({ initialResourceId }: { initialResourceId: number | null }) {
  const router = useRouter()
  const { data: resources, error, loading, reload, setData } = useApi<Resource[]>('/resources')
  const [selectedId, setSelectedId] = useState<number | null>(initialResourceId)

  const resource = useMemo(() => resources?.find((r) => r.id === selectedId) ?? resources?.[0], [resources, selectedId])

  const { register, handleSubmit, reset, watch, setValue, getValues, setError, formState: { errors, isSubmitting, isDirty } } = useForm<WorkingHoursInput>({
    resolver: zodResolver(WorkingHoursSchema),
    defaultValues: { days: [] },
  })

  useEffect(() => {
    if (resource) reset({ days: [...resource.workingHours].sort((a, b) => a.weekday - b.weekday) })
  }, [resource, reset])

  const days = watch('days')
  const mondayOff = days.find((d) => d.weekday === 1)?.isOff ?? true

  function selectResource(id: number) {
    if (isDirty && !confirm('Bạn có thay đổi chưa lưu. Vẫn chuyển?')) return
    setSelectedId(id)
    router.replace(`/admin/working-hours?resource=${id}`, { scroll: false })
  }

  /** Các ô giờ sắp bị ẩn đi mà đang trống: trả về giá trị đã lưu, nếu không form sẽ báo lỗi ở ô không còn nhìn thấy */
  function restoreEmpty(i: number, fields: ('start' | 'end' | 'breakStart' | 'breakEnd')[]) {
    const saved = resource?.workingHours.find((d) => d.weekday === getValues(`days.${i}.weekday`))
    for (const f of fields) if (saved && !getValues(`days.${i}.${f}`)) setValue(`days.${i}.${f}`, saved[f])
  }

  function copyMondayToAll() {
    const mon = getValues('days').find((d) => d.weekday === 1)
    if (!mon || mon.isOff) return
    // Chỉ chép giờ mở/đóng và giờ nghỉ trưa. KHÔNG chép isOff: mỗi ngày giữ trạng thái làm/nghỉ của mình.
    const { start, end, hasBreak, breakStart, breakEnd } = mon
    const next = getValues('days').map((d) => (d.isOff ? d : { ...d, start, end, hasBreak, breakStart, breakEnd }))
    setValue('days', next, { shouldDirty: true, shouldValidate: true })
    toast.info('Đã áp dụng giờ của Thứ hai cho các ngày làm việc')
  }

  async function onSubmit(values: WorkingHoursInput) {
    if (!resource) return
    try {
      const saved = await api<Resource>(`/resources/${resource.id}/working-hours`, { method: 'PUT', body: values })
      setData((prev) => (prev ?? []).map((r) => (r.id === saved.id ? saved : r)))
      toast.success('Đã lưu giờ làm việc', { description: saved.name })
    } catch (e) {
      if (!applyFieldErrors(e, setError)) toastApiError(e, 'Không lưu được giờ làm việc')
    }
  }

  return (
    <>
      <PageHeader title="Giờ làm việc" description="Thiết lập giờ mở cửa, nghỉ trưa theo từng thứ trong tuần." />

      {loading && !resources ? (
        <Skeleton className="h-[480px] rounded-lg" />
      ) : error && !resources ? (
        <Card><ErrorState error={error} onRetry={() => reload()} /></Card>
      ) : !resource ? null : (
        <Card>
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-end sm:justify-between">
            <Field label="Phòng / Nhân viên" htmlFor="wh-resource" className="sm:w-72">
              <Select id="wh-resource" value={resource.id} onChange={(e) => selectResource(Number(e.target.value))}>
                {resources?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <Button variant="outline" onClick={copyMondayToAll} disabled={mondayOff} title={mondayOff ? 'Thứ hai đang nghỉ nên không có giờ để sao chép' : undefined}><Copy className="size-4" /> Dùng giờ Thứ hai cho cả tuần</Button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <ul className="divide-y divide-slate-100">
              {ORDER.map((weekday) => {
                const i = days.findIndex((d) => d.weekday === weekday)
                if (i < 0) return null
                const d = days[i]
                const err = rowError(errors, i)
                return (
                  <li key={weekday} className={cn('grid gap-3 p-4 lg:grid-cols-[150px_1fr_1fr] lg:items-center', d.isOff && 'bg-slate-50/70')}>
                    <div className="flex items-center justify-between gap-3 lg:justify-start">
                      <span className="w-20 font-medium">{WEEKDAY_LABELS[weekday]}</span>
                      <Switch checked={!d.isOff} onChange={(v) => {
                        if (!v) restoreEmpty(i, ['start', 'end', 'breakStart', 'breakEnd'])
                        setValue(`days.${i}.isOff`, !v, { shouldDirty: true, shouldValidate: true })
                      }} label={`${WEEKDAY_LABELS[weekday]} làm việc`} />
                    </div>
                    {d.isOff ? (
                      <p className="text-sm text-slate-400 lg:col-span-2">Nghỉ cả ngày</p>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <Input type="time" step={900} aria-label={`Giờ mở ${WEEKDAY_LABELS[weekday]}`} invalid={!!errors.days?.[i]?.start} aria-describedby={errors.days?.[i]?.start ? `wh-error-${weekday}` : undefined} {...register(`days.${i}.start`)} />
                          <span className="text-slate-400">–</span>
                          <Input type="time" step={900} aria-label={`Giờ đóng ${WEEKDAY_LABELS[weekday]}`} invalid={!!errors.days?.[i]?.end} aria-describedby={errors.days?.[i]?.end ? `wh-error-${weekday}` : undefined} {...register(`days.${i}.end`)} />
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (d.hasBreak) restoreEmpty(i, ['breakStart', 'breakEnd'])
                              setValue(`days.${i}.hasBreak`, !d.hasBreak, { shouldDirty: true, shouldValidate: true })
                            }}
                            aria-pressed={d.hasBreak}
                            aria-label="Bật/tắt nghỉ trưa"
                            title="Nghỉ trưa"
                            className={cn('grid size-11 shrink-0 place-items-center rounded-md border transition', d.hasBreak ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 text-slate-400 hover:bg-slate-50')}
                          >
                            <Coffee className="size-4" />
                          </button>
                          {d.hasBreak ? (
                            <>
                              <Input type="time" step={900} aria-label="Bắt đầu nghỉ" invalid={!!errors.days?.[i]?.breakStart} aria-describedby={errors.days?.[i]?.breakStart ? `wh-error-${weekday}` : undefined} {...register(`days.${i}.breakStart`)} />
                              <span className="text-slate-400">–</span>
                              <Input type="time" step={900} aria-label="Kết thúc nghỉ" invalid={!!errors.days?.[i]?.breakEnd} aria-describedby={errors.days?.[i]?.breakEnd ? `wh-error-${weekday}` : undefined} {...register(`days.${i}.breakEnd`)} />
                            </>
                          ) : (
                            <span className="text-sm text-slate-400">Không nghỉ trưa</span>
                          )}
                        </div>
                      </>
                    )}
                    {err && (
                      <p id={`wh-error-${weekday}`} role="alert" className="flex items-center gap-1 text-xs font-medium text-rose-600 lg:col-span-3 lg:pl-[162px]">
                        <AlertCircle className="size-3.5" /> {err}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 p-4 sm:flex-row sm:justify-end">
              <Button variant="ghost" disabled={!isDirty || isSubmitting} onClick={() => reset()}><Undo2 className="size-4" /> Hoàn tác</Button>
              <Button type="submit" loading={isSubmitting} disabled={!isDirty}>{!isSubmitting && <Save className="size-4" />} Lưu thay đổi</Button>
            </div>
          </form>
        </Card>
      )}
    </>
  )
}
