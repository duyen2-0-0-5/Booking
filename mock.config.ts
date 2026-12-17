/**
 * Cấu hình mặc định của Mock API.
 * Có thể đổi lúc chạy qua:
 *  - Bảng "Mock settings" (góc dưới phải màn hình) -> PATCH /mock-api/config
 *  - Header theo từng request: `x-mock-delay: off | <ms>`, `x-mock-error-rate: 0..1`
 *  - Biến môi trường MOCK_ACCESS_TTL, MOCK_PENDING_TTL (giây)
 */
export const mockConfig = {
  /** Bật độ trễ ngẫu nhiên */
  latency: true,
  latencyMinMs: 200,
  latencyMaxMs: 1500,
  /** Tỷ lệ lỗi 500 ngẫu nhiên (0.05 = 5%). Không áp dụng cho /auth/* và /config */
  errorRate: 0.05,
  /** Thời hạn access token (giây). Mặc định 15 phút, test hạ xuống 10 giây */
  accessTokenTtlSec: Number(process.env.MOCK_ACCESS_TTL ?? 15 * 60),
  /** Đơn PENDING quá thời gian này (giây) tự chuyển EXPIRED. Mặc định 15 phút, test hạ xuống 1 phút */
  pendingTtlSec: Number(process.env.MOCK_PENDING_TTL ?? 15 * 60),
  /** Thời hạn refresh token (giây) */
  refreshTokenTtlSec: 7 * 24 * 60 * 60,
  /** Số lần đăng nhập sai tối đa / phút trước khi trả 429 */
  loginRateLimitPerMin: 5,
}

export type MockConfig = typeof mockConfig
