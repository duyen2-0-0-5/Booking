'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useOptimistic, useTransition } from 'react'

/**
 * Bộ lọc lưu trên URL: F5 / copy link giữ nguyên bộ lọc. Giá trị rỗng thì bỏ khỏi URL.
 * `sp` đổi NGAY khi người dùng bấm (optimistic), `pending` = true cho tới khi trang mới render xong.
 */
export function useUrlFilters() {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useOptimistic(useSearchParams().toString())
  const set = useCallback(
    (patch: Record<string, string | null>) => {
      const q = new URLSearchParams(query)
      for (const [k, v] of Object.entries(patch)) {
        if (v) q.set(k, v)
        else q.delete(k)
      }
      startTransition(() => {
        setQuery(q.toString())
        router.replace(q.size ? `${pathname}?${q}` : pathname, { scroll: false })
      })
    },
    [query, setQuery, router, pathname],
  )
  return { sp: new URLSearchParams(query), set, pending }
}
