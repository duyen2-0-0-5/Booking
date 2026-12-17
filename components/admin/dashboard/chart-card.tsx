'use client'

import { BarChart3, Table2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/states'
import { cn } from '@/lib/cn'
import type { useApi } from '@/lib/use-api'

type Props<T> = {
  title: string
  description: string
  query: ReturnType<typeof useApi<T>>
  isEmpty: (data: T) => boolean
  emptyText: string
  chart: (data: T) => ReactNode
  table: (data: T) => ReactNode
}

/** Khung chung của biểu đồ: loading, rỗng, lỗi riêng từng khối và chế độ xem bảng số liệu */
export function ChartCard<T>({ title, description, query, isEmpty, emptyText, chart, table }: Props<T>) {
  const [asTable, setAsTable] = useState(false)
  const { data, error, loading, reload } = query
  const ready = data !== undefined && !(error && !loading) && !isEmpty(data)
  return (
    <Card className="flex min-w-0 flex-col p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        {ready && (
          <Button variant="ghost" size="icon-sm" aria-pressed={asTable} aria-label={asTable ? 'Xem dạng biểu đồ' : 'Xem dạng bảng'} title={asTable ? 'Xem dạng biểu đồ' : 'Xem dạng bảng'} onClick={() => setAsTable((v) => !v)}>
            {asTable ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
          </Button>
        )}
      </div>
      <div className={cn('flex min-h-64 flex-1 flex-col justify-center transition-opacity', loading && data !== undefined && 'opacity-50')} aria-busy={loading}>
        {data === undefined && loading ? (
          <Skeleton className="h-64" />
        ) : error && !loading ? (
          <ErrorState error={error} onRetry={() => reload()} />
        ) : data === undefined || isEmpty(data) ? (
          <EmptyState icon={BarChart3} title={emptyText} />
        ) : asTable ? (
          <div className="max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label={`Bảng số liệu: ${title}`}>{table(data)}</div>
        ) : (
          chart(data)
        )}
      </div>
    </Card>
  )
}

export function DataTable({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-white text-left text-xs text-slate-500">
        <tr>{head.map((h, i) => <th key={h} scope="col" className={cn('border-b border-slate-200 py-2 font-medium', i > 0 && 'text-right')}>{h}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cn('py-2', j > 0 && 'text-right tabular-nums')}>{c}</td>)}</tr>)}
      </tbody>
    </table>
  )
}
