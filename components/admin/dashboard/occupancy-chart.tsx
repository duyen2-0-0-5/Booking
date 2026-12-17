import { formatDuration, formatPercent } from '@/lib/format'
import type { OccupancyRow } from '@/lib/schemas'
import { DataTable } from './chart-card'

/** Thanh ngang trên thang cố định 0–100% để các khoảng thời gian so sánh được với nhau */
export function OccupancyChart({ rows }: { rows: OccupancyRow[] }) {
  return (
    <ul className="space-y-5">
      {rows.map((r) => {
        const detail = `${formatDuration(r.servedMin)} phục vụ / ${formatDuration(r.workingMin)} làm việc`
        return (
          <li key={r.resourceId} className="group relative rounded" tabIndex={0} aria-label={`${r.resourceName}: ${formatPercent(r.rate)}, ${detail}`}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm">
              <span className="truncate text-slate-700">{r.resourceName}</span>
              <span className="font-semibold tabular-nums">{formatPercent(r.rate)}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-r bg-brand-100">
              <div className="h-full rounded-r bg-brand-600 group-hover:bg-brand-800" style={{ width: `${r.rate * 100}%` }} />
            </div>
            <p className="pointer-events-none absolute right-0 top-full z-10 mt-1 hidden w-max max-w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 shadow-md group-hover:block group-focus-visible:block">{detail}</p>
          </li>
        )
      })}
    </ul>
  )
}

export function OccupancyTable({ rows }: { rows: OccupancyRow[] }) {
  return <DataTable head={['Phòng / Nhân viên', 'Phục vụ', 'Làm việc', 'Tỷ lệ']} rows={rows.map((r) => [r.resourceName, formatDuration(r.servedMin), formatDuration(r.workingMin), formatPercent(r.rate)])} />
}
