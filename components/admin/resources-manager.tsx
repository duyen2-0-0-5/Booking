'use client'

import { Clock, DoorOpen, Pencil, Plus, Trash2, UserRound, Users } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { isApiError } from '@/lib/api-types'
import { toastApiError } from '@/lib/notify'
import type { Resource } from '@/lib/schemas'
import { useApi } from '@/lib/use-api'
import { useOptimisticToggle } from '@/lib/use-optimistic-toggle'
import { WEEKDAY_LABELS } from '@/lib/time'
import { ResourceFormModal } from './resource-form'

function summarizeHours(r: Resource) {
  const open = r.workingHours.filter((d) => !d.isOff)
  if (!open.length) return 'Không làm việc'
  const first = open.find((d) => d.weekday === 1) ?? open[0]
  const offDays = r.workingHours.filter((d) => d.isOff).map((d) => WEEKDAY_LABELS[d.weekday])
  return `${first.start}–${first.end}${offDays.length ? ` · nghỉ ${offDays.join(', ')}` : ''}`
}

export function ResourcesManager() {
  const { data, error, loading, reload, setData } = useApi<Resource[]>('/resources')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Resource | null>(null)
  const [deleting, setDeleting] = useState<Resource | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const { toggle, pending } = useOptimisticToggle<Resource>('/resources', setData)

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await api(`/resources/${deleting.id}`, { method: 'DELETE' })
      setData((prev) => (prev ?? []).filter((x) => x.id !== deleting.id))
      toast.success(`Đã xoá “${deleting.name}”`)
      setDeleting(null)
    } catch (e) {
      toastApiError(e, 'Không xoá được')
      if (isApiError(e, 'RESOURCE_IN_USE')) setDeleting(null) // thử lại cũng vô ích
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Phòng & Nhân viên"
        description="Mỗi đơn đặt lịch được gán cho một phòng hoặc một kỹ thuật viên."
        actions={<Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className="size-4" /> Thêm mới</Button>}
      />

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-44 rounded-lg" />)}</div>
      ) : error && !data ? (
        <Card><ErrorState error={error} onRetry={() => reload()} /></Card>
      ) : !data?.length ? (
        <Card><EmptyState icon={Users} title="Chưa có phòng hoặc nhân viên" /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((r) => {
            const Icon = r.type === 'ROOM' ? DoorOpen : UserRound
            return (
              <Card key={r.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-50 text-brand-600"><Icon className="size-5" /></span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{r.name}</p>
                      <Badge tone={r.type === 'ROOM' ? 'slate' : 'brand'} className="mt-1">{r.type === 'ROOM' ? 'Phòng' : 'Nhân viên'}</Badge>
                    </div>
                  </div>
                  <Switch checked={r.active} disabled={pending.has(r.id)} onChange={(v) => toggle(r, v)} label={`Bật/tắt ${r.name}`} />
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-slate-500">{r.description || '—'}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500"><Clock className="size-3.5" /> {summarizeHours(r)}</p>
                <div className="mt-4 flex items-center gap-1 border-t border-slate-100 pt-3">
                  <Link href={`/admin/working-hours?resource=${r.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
                    <Clock className="size-4" /> Giờ làm
                  </Link>
                  <div className="ml-auto flex gap-1">
                    <Button size="icon-sm" variant="ghost" aria-label={`Sửa ${r.name}`} onClick={() => { setEditing(r); setFormOpen(true) }}><Pencil className="size-4" /></Button>
                    <Button size="icon-sm" variant="ghost" className="hover:bg-rose-50 hover:text-rose-600" aria-label={`Xoá ${r.name}`} onClick={() => setDeleting(r)}><Trash2 className="size-4" /></Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <ResourceFormModal
        open={formOpen}
        editing={editing}
        onClose={() => setFormOpen(false)}
        onSaved={(saved) => {
          setData((prev) => {
            const arr = prev ?? []
            return arr.some((x) => x.id === saved.id) ? arr.map((x) => (x.id === saved.id ? saved : x)) : [...arr, saved]
          })
          setFormOpen(false)
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Xoá phòng / nhân viên?"
        message={<>Xoá <b>{deleting?.name}</b> và các ngày nghỉ riêng của mục này.</>}
        confirmText="Xoá"
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
