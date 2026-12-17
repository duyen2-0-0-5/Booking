'use client'

import { FlaskConical } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'

const MockPanelBody = dynamic(() => import('./mock-panel-body'), { ssr: false })

/** Nút mở bảng điều khiển Mock API (chỉ để phát triển/kiểm thử) */
export function MockPanel() {
  const [open, setOpen] = useState(false)
  return (
    <div className="pointer-events-none fixed bottom-20 right-4 lg:bottom-4 z-40 flex flex-col items-end print:hidden [&>*]:pointer-events-auto">
      {open && <MockPanelBody onClose={() => setOpen(false)} />}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Mở cấu hình Mock API"
        aria-expanded={open}
        className="grid size-11 place-items-center rounded-full bg-slate-900 text-white shadow-md transition hover:bg-slate-700"
      >
        <FlaskConical className="size-5" />
      </button>
    </div>
  )
}
