'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api-client'
import { ApiError } from './api-types'

type State<T> = { data: T | undefined; error: ApiError | null; loading: boolean }

/**
 * Hook tải dữ liệu đơn giản: tự huỷ request cũ, bỏ qua response đến muộn,
 * trả về `reload` và `setData` (để optimistic update).
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ data: undefined, error: null, loading: !!path })
  const reqId = useRef(0)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!path) return
      const id = ++reqId.current
      if (!opts?.silent) setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const data = await api<T>(path)
        if (id === reqId.current) setState({ data, error: null, loading: false })
        return data
      } catch (e) {
        if (id !== reqId.current) return
        const err = e instanceof ApiError ? e : new ApiError(0, 'INTERNAL_ERROR', String(e))
        setState((s) => ({ ...s, error: err, loading: false }))
      }
    },
    [path],
  )

  useEffect(() => {
    void load()
    return () => {
      reqId.current++
    }
  }, [load])

  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setState((s) => ({
      ...s,
      data: typeof updater === 'function' ? (updater as (p: T | undefined) => T)(s.data) : updater,
    }))
  }, [])

  return { ...state, reload: load, setData }
}
