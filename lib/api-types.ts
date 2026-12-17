/** Hợp đồng response chuẩn (xem MOCK_API.md) */
export type ApiErrorBody = {
  code: ErrorCode
  message: string
  details?: Record<string, unknown>
}

export type ApiEnvelope<T> =
  | { success: true; data: T; error: null }
  | { success: false; data: null; error: ApiErrorBody }

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'BOOKING_INVALID_TRANSITION',
  'AUTH_TOKEN_EXPIRED',
  'AUTH_TOKEN_REUSED',
  'AUTH_UNAUTHENTICATED',
  'AUTH_SESSION_REVOKED',
  'AUTH_INVALID_CREDENTIALS',
  'FORBIDDEN',
  'BOOKING_POLICY_VIOLATION',
  'NOT_FOUND',
  'BOOKING_SLOT_TAKEN',
  'BOOKING_VERSION_CONFLICT',
  'IDEMPOTENCY_KEY_MISMATCH',
  'RESOURCE_IN_USE',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  'NETWORK_ERROR',
] as const
export type ErrorCode = (typeof ERROR_CODES)[number]

/** Lỗi API phía FE. Luôn xử lý dựa vào `code`, KHÔNG dựa vào `message`. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message: string,
    public details?: Record<string, unknown>,
  ) {
    super(message)
    this.name = 'ApiError'
  }

  /** Lỗi từng field của VALIDATION_ERROR: { name: 'Tên đã tồn tại' } */
  get fieldErrors(): Record<string, string> {
    const f = this.details?.fields
    return f && typeof f === 'object' ? (f as Record<string, string>) : {}
  }
}

export function isApiError(e: unknown, code?: ErrorCode): e is ApiError {
  return e instanceof ApiError && (code === undefined || e.code === code)
}
