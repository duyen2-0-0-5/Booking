import { Flower2 } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/cn'

export function Logo({ href = '/', className, light }: { href?: string; className?: string; light?: boolean }) {
  return (
    <Link href={href} className={cn('flex items-center gap-2 font-bold tracking-tight', light ? 'text-white' : 'text-slate-900', className)}>
      <span className="grid size-8 place-items-center rounded-md bg-brand-600 text-white">
        <Flower2 className="size-5" aria-hidden />
      </span>
      <span className="text-lg">Bloom<span className={light ? 'text-brand-100' : 'text-brand-600'}> Spa</span></span>
    </Link>
  )
}
