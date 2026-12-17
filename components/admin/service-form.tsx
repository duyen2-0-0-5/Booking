'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { Save } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/field'
import { Modal } from '@/components/ui/modal'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { formatVnd } from '@/lib/format'
import { applyFieldErrors, toastApiError } from '@/lib/notify'
import { ServiceInputSchema, type Service, type ServiceInput } from '@/lib/schemas'

const EMPTY: ServiceInput = { name: '', description: '', durationMin: 30, cleanupMin: 10, price: 100_000, active: true }

type Props = { open: boolean; editing: Service | null; onClose: () => void; onSaved: (s: Service) => void }

export function ServiceFormModal({ open, ...rest }: Props) {
  // Mỗi lần mở là một form mới. Không reset bằng effect: effect chạy sau khi ô đã hiện, có thể xoá mất chữ vừa gõ
  return open ? <Content {...rest} /> : null
}

function Content({ editing, onClose, onSaved }: Omit<Props, 'open'>) {
  const { register, handleSubmit, setError, watch, setValue, formState: { errors, isSubmitting } } = useForm<ServiceInput>({
    resolver: zodResolver(ServiceInputSchema),
    defaultValues: editing ?? EMPTY,
  })

  const price = watch('price')
  const active = watch('active')

  async function onSubmit(values: ServiceInput) {
    try {
      const saved = editing
        ? await api<Service>(`/services/${editing.id}`, { method: 'PUT', body: values })
        : await api<Service>('/services', { method: 'POST', body: values })
      toast.success(editing ? 'Đã cập nhật dịch vụ' : 'Đã thêm dịch vụ mới')
      onSaved(saved)
    } catch (e) {
      // Lỗi từ server (ví dụ "Tên dịch vụ đã tồn tại") hiển thị đúng dưới từng ô
      if (!applyFieldErrors(e, setError)) toastApiError(e, 'Không lưu được dịch vụ')
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      locked={isSubmitting}
      title={editing ? 'Sửa dịch vụ' : 'Thêm dịch vụ'}
      description="Thời lượng tính bằng phút. Thời gian dọn dẹp được cộng sau mỗi lượt."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSubmitting}>Huỷ</Button>
          <Button type="submit" form="service-form" loading={isSubmitting}>{!isSubmitting && <Save className="size-4" />} Lưu</Button>
        </>
      }
    >
      <form id="service-form" onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên dịch vụ" htmlFor="svc-name" error={errors.name?.message} required className="sm:col-span-2">
          <Input id="svc-name" autoFocus invalid={!!errors.name} {...register('name')} placeholder="VD: Massage body" />
        </Field>
        <Field label="Mô tả" htmlFor="svc-desc" error={errors.description?.message} className="sm:col-span-2">
          <Textarea id="svc-desc" rows={2} invalid={!!errors.description} {...register('description')} />
        </Field>
        <Field label="Thời lượng (phút)" htmlFor="svc-dur" error={errors.durationMin?.message} required>
          <Input id="svc-dur" type="number" inputMode="numeric" step={5} min={5} invalid={!!errors.durationMin} {...register('durationMin', { valueAsNumber: true })} />
        </Field>
        <Field label="Dọn dẹp (phút)" htmlFor="svc-clean" error={errors.cleanupMin?.message} required>
          <Input id="svc-clean" type="number" inputMode="numeric" step={5} min={0} invalid={!!errors.cleanupMin} {...register('cleanupMin', { valueAsNumber: true })} />
        </Field>
        <Field
          label="Giá (VNĐ)"
          htmlFor="svc-price"
          error={errors.price?.message}
          hint={Number.isFinite(price) ? `Hiển thị: ${formatVnd(price)}` : undefined}
          required
          className="sm:col-span-2"
        >
          <Input id="svc-price" type="number" inputMode="numeric" step={1000} min={0} invalid={!!errors.price} {...register('price', { valueAsNumber: true })} />
        </Field>
        <div className="flex items-center justify-between rounded-md border border-slate-200 p-3 sm:col-span-2">
          <div>
            <p className="text-sm font-medium">Đang hoạt động</p>
            <p className="text-xs text-slate-500">Khách hàng chỉ thấy dịch vụ đang hoạt động.</p>
          </div>
          <Switch checked={active} onChange={(v) => setValue('active', v, { shouldDirty: true })} label="Đang hoạt động" />
        </div>
      </form>
    </Modal>
  )
}
