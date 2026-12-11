import { Home, SearchX } from 'lucide-react'
import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-[70dvh] place-items-center px-4">
      <div className="max-w-md text-center">
        <div className="mx-auto grid size-16 place-items-center rounded-lg bg-slate-100 text-slate-500">
          <SearchX className="size-8" />
        </div>
        <p className="mt-6 text-sm font-semibold text-brand-600">Lỗi 404</p>
        <h1 className="mt-1 text-2xl font-bold">Không tìm thấy trang</h1>
        <p className="mt-2 text-slate-500">Đường dẫn không tồn tại hoặc dữ liệu đã bị xoá.</p>
        <Link href="/" className="mt-8 inline-flex h-11 items-center gap-2 rounded-md bg-brand-600 px-5 text-sm font-medium text-white hover:bg-brand-700">
          <Home className="size-4" /> Về trang chủ
        </Link>
      </div>
    </main>
  )
}
