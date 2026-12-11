import { AlertCircle } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from '@/lib/cn'

const control =
  'w-full rounded-md border bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition ' +
  'focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/15 disabled:bg-slate-100 disabled:text-slate-500'

const stateCls = (invalid?: boolean) =>
  invalid ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : 'border-slate-300'

type InvalidProp = { invalid?: boolean }

export function Input({ className, invalid, ...props }: ComponentProps<'input'> & InvalidProp) {
  return <input aria-invalid={invalid || undefined} className={cn(control, 'h-11', stateCls(invalid), className)} {...props} />
}

export function Textarea({ className, invalid, ...props }: ComponentProps<'textarea'> & InvalidProp) {
  return <textarea aria-invalid={invalid || undefined} className={cn(control, 'min-h-20 py-2.5', stateCls(invalid), className)} {...props} />
}

export function Select({ className, invalid, children, ...props }: ComponentProps<'select'> & InvalidProp) {
  return (
    <select aria-invalid={invalid || undefined} className={cn(control, 'h-11 pr-8', stateCls(invalid), className)} {...props}>
      {children}
    </select>
  )
}

type FieldProps = {
  label?: ReactNode
  htmlFor?: string
  error?: string
  hint?: ReactNode
  required?: boolean
  className?: string
  children: ReactNode
}

/** Bọc 1 ô nhập: nhãn + ô + lỗi ngay dưới ô */
export function Field({ label, htmlFor, error, hint, required, className, children }: FieldProps) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={htmlFor ? `${htmlFor}-error` : undefined} role="alert" className="flex items-start gap-1 text-xs font-medium text-rose-600">
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  )
}
