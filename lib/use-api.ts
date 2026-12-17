'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from './api-client'
import { ApiError } from './api-types'

type State<T> = {
  data: T | undefined
  error: ApiError | null
  loading: boolean
  /** `data` là của path nào */
  dataPath: string | null
}

/**
 * Hook tải dữ liệu đơn giản: tự huỷ request cũ, bỏ qua response đến muộn,
 * `initial`: dữ liệu lần đầu lấy ở Server Component (null = server không lấy được => client tự tải),
 * trả về `reload` và `setData` (để optimistic update).
 */
export function useApi<T>(path: string | null, initial?: T | null) {
  const seeded = initial !== undefined && initial !== null
  const [state, setState] = useState<State<T>>({ data: seeded ? initial : undefined, error: null, loading: !!path && !seeded, dataPath: path })
  /** path đã có dữ liệu từ Server Component => lần đầu không gọi lại */
  const seededPath = useRef(seeded ? path : null)
  const reqId = useRef(0)

  const load = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!path) return
      const id = ++reqId.current
      if (!opts?.silent) setState((s) => ({ ...s, loading: true, error: null }))
      try {
        const data = await api<T>(path)
        if (id === reqId.current) setState({ data, error: null, loading: false, dataPath: path })
        return data
      } catch (e) {
        if (id !== reqId.current) return
        const err = e instanceof ApiError ? e : new ApiError(0, 'INTERNAL_ERROR', String(e))
        // Tải ngầm thất bại thì giữ dữ liệu đang hiển thị, không thay bằng màn hình lỗi.
        // Nhưng nếu path đã đổi (ví dụ đổi ngày) thì phải BỎ dữ liệu cũ: giữ lại là hiện giờ trống
        // của ngày trước dưới tên ngày mới, người dùng sẽ đặt nhầm ngày.
        setState((s) => (opts?.silent && s.data !== undefined && !s.loading ? s : { data: s.dataPath === path ? s.data : undefined, dataPath: path, error: err, loading: false }))
      }
    },
    [path],
  )

  useEffect(() => {
    if (seededPath.current !== path) {
      seededPath.current = null
      void load()
    }
    return () => {
      reqId.current++
    }
  }, [load, path])

  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setState((s) => ({
      ...s,
      data: typeof updater === 'function' ? (updater as (p: T | undefined) => T)(s.data) : updater,
    }))
  }, [])

  return { data: state.data, error: state.error, loading: state.loading, reload: load, setData }
}
