'use client'

import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'
import { Modal } from './modal'

type Props = {
  open: boolean
  title: string
  message: ReactNode
  confirmText?: string
  tone?: 'danger' | 'primary'
  loading?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({ open, title, message, confirmText = 'Xác nhận', tone = 'danger', loading, onConfirm, onClose }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      locked={loading}
      size="sm"
      title={title}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={loading}>Huỷ bỏ</Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmText}</Button>
        </>
      }
    >
      <div className="flex gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-full bg-rose-50 text-rose-600">
          <AlertTriangle className="size-5" aria-hidden />
        </div>
        <div className="text-sm text-slate-600">{message}</div>
      </div>
    </Modal>
  )
}
