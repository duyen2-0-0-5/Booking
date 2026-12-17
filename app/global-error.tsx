'use client'

import './globals.css'

/** Lỗi ở chính layout gốc: phải tự có <html>, <body> và không dựa vào component nào khác */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="vi">
      <body className="grid min-h-dvh place-items-center px-4 font-sans">
        <div className="text-center">
          <h1 className="text-xl font-bold">Ứng dụng gặp lỗi</h1>
          <p className="mt-2 text-slate-500">Vui lòng thử lại.</p>
          <button type="button" onClick={reset} className="mt-6 h-11 rounded-md bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700">Thử lại</button>
        </div>
      </body>
    </html>
  )
}
