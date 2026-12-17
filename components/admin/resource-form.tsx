'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { DoorOpen, Save, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { Modal } from '@/components/ui/modal'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { cn } from '@/lib/cn'
import { applyFieldErrors, toastApiError } from '@/lib/notify'
import { ResourceInputSchema, type Resource, type ResourceInput } from '@/lib/schemas'

const EMPTY: ResourceInput = { name: '', type: 'STAFF', description: '', active: true }

type Props = { open: boolean; editing: Resource | null; onClose: () => void; onSaved: (r: Resource) => void }

export function ResourceFormModal({ open, ...rest }: Props) {
  // Mỗi lần mở là một form mới. Không reset bằng effect: effect chạy sau khi ô đã hiện, có thể xoá mất chữ vừa gõ
  return open ? <Content {...rest} /> : null
}

function Content({ editing, onClose, onSaved }: Omit<Props, 'open'>) {
  const { register, handleSubmit, setError, watch, setValue, formState: { errors, isSubmitting } } = useForm<ResourceInput>({
    resolver: zodResolver(ResourceInputSchema),
    defaultValues: editing ? { name: editing.name, type: editing.type, description: editing.description, active: editing.active } : EMPTY,
  })

  const type = watch('type')
  const active = watch('active')

  async function onSubmit(values: ResourceInput) {
    try {
      const saved = editing
        ? await api<Resource>(`/resources/${editing.id}`, { method: 'PUT', body: values })
        : await api<Resource>('/resources', { method: 'POST', body: values })
      toast.success(editing ? 'Đã cập nhật' : 'Đã thêm mới', { description: saved.name })
      onSaved(saved)
    } catch (e) {
      if (!applyFieldErrors(e, setError)) toastApiError(e, 'Không lưu được')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={isSubmitting}
      title={editing ? 'Sửa phòng / nhân viên' : 'Thêm phòng / nhân viên'}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>Huỷ</Button>
          <Button type="submit" form="resource-form" loading={isSubmitting}>{!isSubmitting && <Save className="size-4" />} Lưu</Button>
        </>
      }
    >
      <form id="resource-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Loại</legend>
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: 'STAFF', label: 'Nhân viên', icon: UserRound },
              { v: 'ROOM', label: 'Phòng', icon: DoorOpen },
            ] as const).map(({ v, label, icon: Icon }) => (
              <label key={v} className={cn('flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-medium transition', type === v ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100' : 'border-slate-300 text-slate-600 hover:bg-slate-50')}>
                <input type="radio" value={v} className="sr-only" {...register('type')} />
                <Icon className="size-4" /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Tên" htmlFor="res-name" error={errors.name?.message} required>
          <Input id="res-name" invalid={!!errors.name} {...register('name')} placeholder={type === 'ROOM' ? 'VD: Phòng VIP 3' : 'VD: KTV Ngọc Mai'} />
        </Field>
        <Field label="Mô tả" htmlFor="res-desc" error={errors.description?.message}>
          <Textarea id="res-desc" rows={2} invalid={!!errors.description} {...register('description')} />
        </Field>
        <div className="flex items-center justify-between rounded-md border border-slate-200 p-3">
          <p className="text-sm font-medium">Nhận khách</p>
          <Switch checked={active} onChange={(v) => setValue('active', v)} label="Nhận khách" />
        </div>
        {!editing && <p className="text-xs text-slate-500">Giờ làm mặc định: T2–T7 08:00–18:00, nghỉ trưa 12:00–13:00. Có thể chỉnh ở trang Giờ làm việc.</p>}
      </form>
    </Modal>
  )
}
