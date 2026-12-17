'use client'

import { useRouter } from 'next/navigation'
import { startTransition, useEffect } from 'react'
import { Card } from './ui/card'
import { ErrorState } from './ui/states'

/** Dùng chung cho các error.tsx: lỗi khi render chỉ thay phần nội dung, header/sidebar vẫn dùng được */
export function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter()
  useEffect(() => console.error(error), [error])
  return (
    <Card>
      <ErrorState
        error={new Error(error.digest ? `Đã có lỗi khi hiển thị trang (mã ${error.digest}).` : 'Đã có lỗi khi hiển thị trang.')}
        // refresh() lấy lại dữ liệu từ server, reset() render lại. Chỉ gọi reset() thì lỗi phía server sẽ lặp lại.
        onRetry={() => startTransition(() => {
          router.refresh()
          reset()
        })}
      />
    </Card>
  )
}
