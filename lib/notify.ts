import { toast } from 'sonner'
import { isApiError } from './api-types'

/** Toast lỗi API thống nhất — phân nhánh theo error.code, không theo message */
export function toastApiError(e: unknown, fallback = 'Đã có lỗi xảy ra') {
  if (!isApiError(e)) {
    toast.error(fallback)
    return
  }
  switch (e.code) {
    case 'RATE_LIMITED': {
      const sec = Number(e.details?.retryAfterSec ?? 60)
      toast.warning(`Bạn thao tác quá nhanh. Vui lòng thử lại sau ${sec} giây.`)
      return
    }
    case 'NETWORK_ERROR':
      toast.error('Mất kết nối mạng', { description: e.message })
      return
    case 'INTERNAL_ERROR':
      toast.error('Máy chủ gặp sự cố', { description: 'Vui lòng thử lại.' })
      return
    case 'VALIDATION_ERROR':
      toast.error('Dữ liệu chưa hợp lệ', { description: 'Vui lòng kiểm tra các ô được đánh dấu.' })
      return
    case 'AUTH_TOKEN_REUSED':
    case 'AUTH_SESSION_REVOKED':
    case 'AUTH_UNAUTHENTICATED':
      // api-client đã tự đăng xuất
      return
    default:
      toast.error(e.message || fallback)
  }
}

/** Đổ lỗi từng field của VALIDATION_ERROR vào react-hook-form */
export function applyFieldErrors(
  e: unknown,
  setError: (name: never, error: { type: string; message: string }) => void,
): boolean {
  if (!isApiError(e, 'VALIDATION_ERROR')) return false
  const fields = e.fieldErrors
  for (const [name, message] of Object.entries(fields)) {
    setError(name as never, { type: 'server', message })
  }
  return Object.keys(fields).length > 0
}
