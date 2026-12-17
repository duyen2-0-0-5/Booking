'use client'

import { Clock, Pencil, Plus, Search, HandHeart, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api-client'
import { formatDuration, formatVnd } from '@/lib/format'
import { toastApiError } from '@/lib/notify'
import type { Service } from '@/lib/schemas'
import { fold } from '@/lib/text'
import { useApi } from '@/lib/use-api'
import { useOptimisticToggle } from '@/lib/use-optimistic-toggle'
import { ServiceFormModal } from './service-form'

export function ServicesManager() {
  const { data, error, loading, reload, setData } = useApi<Service[]>('/services')
  const [q, setQ] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [deleting, setDeleting] = useState<Service | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const { toggle, pending } = useOptimisticToggle<Service>('/services', setData)

  const list = useMemo(
    () => (data ?? []).filter((s) => fold(s.name).includes(fold(q.trim()))),
    [data, q],
  )

  function openCreate() {
    setEditing(null)
    setFormOpen(true)
  }

  async function confirmDelete() {
    if (!deleting) return
    setDeleteLoading(true)
    try {
      await api(`/services/${deleting.id}`, { method: 'DELETE' })
      setData((prev) => (prev ?? []).filter((x) => x.id !== deleting.id))
      toast.success(`Đã xoá “${deleting.name}”`)
      setDeleting(null)
    } catch (e) {
      toastApiError(e, 'Không xoá được dịch vụ')
    } finally {
      setDeleteLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Dịch vụ"
        description="Quản lý tên, thời lượng, thời gian dọn dẹp và giá."
        actions={<Button onClick={openCreate}><Plus className="size-4" /> Thêm dịch vụ</Button>}
      />

      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên dịch vụ..." className="pl-10" aria-label="Tìm dịch vụ" />
          </div>
        </div>

        {loading && !data ? (
          <div className="space-y-3 p-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : error && !data ? (
          <ErrorState error={error} onRetry={() => reload()} />
        ) : !list.length ? (
          <EmptyState icon={HandHeart} title={q ? 'Không tìm thấy dịch vụ phù hợp' : 'Chưa có dịch vụ'} action={!q && <Button size="sm" onClick={openCreate}><Plus className="size-4" /> Thêm dịch vụ</Button>} />
        ) : (
          <>
            {/* Bảng cho màn hình >= md */}
            <table className="hidden w-full text-sm md:table">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Dịch vụ</th>
                  <th className="px-4 py-3 font-medium">Thời lượng</th>
                  <th className="px-4 py-3 font-medium">Dọn dẹp</th>
                  <th className="px-4 py-3 text-right font-medium">Giá</th>
                  <th className="px-4 py-3 font-medium">Hoạt động</th>
                  <th className="px-4 py-3"><span className="sr-only">Thao tác</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{s.name}</p>
                      <p className="line-clamp-1 text-xs text-slate-500">{s.description}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{formatDuration(s.durationMin)}</td>
                    <td className="px-4 py-3 text-slate-600">{s.cleanupMin} phút</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">{formatVnd(s.price)}</td>
                    <td className="px-4 py-3">
                      <Switch checked={s.active} disabled={pending.has(s.id)} onChange={(v) => toggle(s, v)} label={`Bật/tắt ${s.name}`} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="icon-sm" variant="ghost" aria-label={`Sửa ${s.name}`} onClick={() => { setEditing(s); setFormOpen(true) }}><Pencil className="size-4" /></Button>
                        <Button size="icon-sm" variant="ghost" className="hover:bg-rose-50 hover:text-rose-600" aria-label={`Xoá ${s.name}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Thẻ cho mobile */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {list.map((s) => (
                <li key={s.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{s.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><Clock className="size-3.5" />{formatDuration(s.durationMin)} + {s.cleanupMin}p dọn</span>
                        {!s.active && <Badge tone="gray">Tạm tắt</Badge>}
                      </div>
                    </div>
                    <Switch checked={s.active} disabled={pending.has(s.id)} onChange={(v) => toggle(s, v)} label={`Bật/tắt ${s.name}`} />
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-semibold text-brand-700">{formatVnd(s.price)}</span>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" aria-label={`Sửa ${s.name}`} onClick={() => { setEditing(s); setFormOpen(true) }}><Pencil className="size-4" /></Button>
                      <Button size="icon" variant="ghost" className="text-rose-600" aria-label={`Xoá ${s.name}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" /></Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ServiceFormModal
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
        title="Xoá dịch vụ?"
        message={<>Dịch vụ <b>{deleting?.name}</b> sẽ bị xoá vĩnh viễn. Thao tác này không thể hoàn tác.</>}
        confirmText="Xoá"
        loading={deleteLoading}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}
