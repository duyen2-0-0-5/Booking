import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from './button'

type Props = { page: number; pageSize: number; total: number; onChange: (p: number) => void; disabled?: boolean }

export function Pagination({ page, pageSize, total, onChange, disabled }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (total === 0) return null
  const from = (page - 1) * pageSize + 1
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-between gap-3 text-sm text-slate-500">
      <span className="tabular-nums">{Math.min(from, total)}–{Math.min(page * pageSize, total)} / {total}</span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Trang trước" disabled={disabled || page <= 1} onClick={() => onChange(page - 1)}><ChevronLeft className="size-4" /></Button>
        <span className="tabular-nums">Trang {page}/{pages}</span>
        <Button variant="outline" size="icon" aria-label="Trang sau" disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}><ChevronRight className="size-4" /></Button>
      </div>
    </nav>
  )
}
