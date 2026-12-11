'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { api } from './api-client'
import { toastApiError } from './notify'

type WithActive = { id: number; active: boolean; name: string }

/**
 * Optimistic update cho bật/tắt active:
 * UI đổi ngay => gọi API => lỗi thì rollback về giá trị cũ và báo toast.
 */
export function useOptimisticToggle<T extends WithActive>(
  basePath: string,
  setList: (updater: (prev: T[] | undefined) => T[]) => void,
) {
  const [pending, setPending] = useState<Set<number>>(new Set())

  async function toggle(item: T, next: boolean) {
    const patch = (active: boolean) => setList((prev) => (prev ?? []).map((x) => (x.id === item.id ? { ...x, active } : x)))
    patch(next)
    setPending((s) => new Set(s).add(item.id))
    try {
      await api(`${basePath}/${item.id}`, { method: 'PATCH', body: { active: next } })
      toast.success(`${next ? 'Đã bật' : 'Đã tắt'} “${item.name}”`)
    } catch (e) {
      patch(!next) // rollback
      toastApiError(e, 'Không đổi được trạng thái')
      toast.info(`Đã hoàn tác trạng thái của “${item.name}”`)
    } finally {
      setPending((s) => {
        const n = new Set(s)
        n.delete(item.id)
        return n
      })
    }
  }

  return { toggle, pending }
}
