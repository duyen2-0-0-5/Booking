'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useCallback, useMemo } from 'react'
import { MAX_SERVICES } from './schemas'

export type WizardStep = 1 | 2 | 3

export type BookingParams = {
  step: WizardStep
  serviceIds: number[]
  resourceId: number | null
  date: string | null
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function parse(sp: URLSearchParams): BookingParams {
  const serviceIds = [...new Set((sp.get('services') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX_SERVICES)
  const r = Number(sp.get('resource'))
  const resourceId = Number.isInteger(r) && r > 0 ? r : null
  const d = sp.get('date')
  const date = d && DATE_RE.test(d) ? d : null
  const s = Number(sp.get('step'))
  // Không cho nhảy cóc: thiếu dữ liệu bước trước thì lùi về bước đó
  const maxStep: WizardStep = !serviceIds.length ? 1 : !resourceId ? 2 : 3
  const step = (Math.min(s >= 1 && s <= 3 ? s : 1, maxStep) as WizardStep)
  return { step, serviceIds, resourceId, date }
}

/**
 * Trạng thái wizard lưu trên URL: ?services=1,2&resource=3&date=2026-12-10&step=3
 * Dùng History API (Next.js đồng bộ với useSearchParams) thay cho router.push: server không cần các
 * tham số này, nên đổi bước không phải chờ một vòng gọi server.
 * => F5 không mất dữ liệu, copy link gửi người khác vẫn mở đúng bước.
 */
export function useBookingParams() {
  const sp = useSearchParams()
  const pathname = usePathname()
  const params = useMemo(() => parse(new URLSearchParams(sp.toString())), [sp])

  const update = useCallback(
    (patch: Partial<BookingParams>, opts?: { push?: boolean }) => {
      const next = { ...params, ...patch }
      const q = new URLSearchParams()
      if (next.serviceIds.length) q.set('services', next.serviceIds.join(','))
      if (next.resourceId) q.set('resource', String(next.resourceId))
      if (next.date) q.set('date', next.date)
      q.set('step', String(next.step))
      const url = `${pathname}?${q}`
      if (opts?.push) window.history.pushState(null, '', url)
      else window.history.replaceState(null, '', url)
    },
    [params, pathname],
  )

  const reset = useCallback(() => window.history.replaceState(null, '', pathname), [pathname])

  return { params, update, reset }
}
