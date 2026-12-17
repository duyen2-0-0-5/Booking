'use client'

import { Menu, X } from 'lucide-react'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

/** Client vì có trạng thái đóng/mở. Nội dung (`children`) vẫn do server render. */
export function MobileMenu({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  return (
    <>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} className="grid size-11 place-items-center rounded-md text-slate-600 hover:bg-slate-100 md:hidden">
        {open ? <X className="size-6" /> : <Menu className="size-6" />}
      </button>
      {open && <div className="absolute inset-x-0 top-full animate-fade-in border-y border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden">{children}</div>}
    </>
  )
}
