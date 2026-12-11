# Hợp đồng Mock API

> Đây là "hợp đồng API" mà Backend thật phải tuân theo. FE chỉ gọi API qua `lib/api-client.ts`
> với base URL `NEXT_PUBLIC_API_URL` (mặc định `/mock-api`).

## 1. Quy ước chung

**Response chuẩn**

```json
{ "success": true,  "data": { }, "error": null }
{ "success": false, "data": null, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { } } }
```

- FE xử lý lỗi theo `error.code`, **không** theo `message`.
- Thời gian: nhận và trả ISO-8601 UTC (`2026-12-10T02:00:00Z`). Riêng tham số `date` là ngày theo giờ Việt Nam (`2026-12-10`).
- Xác thực: cookie `httpOnly` (`bk_at` = access token, `bk_rt` = refresh token, path `/mock-api/auth`), `SameSite=Lax`.
  FE gửi `credentials: 'include'`, JS không đọc được token.

**Điều khiển mock**

| Cách | Ý nghĩa |
|---|---|
| `mock.config.ts` | Giá trị mặc định: độ trễ 200–1500ms, lỗi 500 ngẫu nhiên 5%, access token 15 phút |
| `PATCH /mock-api/config` | Đổi lúc chạy: `{ latency, errorRate, accessTokenTtlSec, reset }` (bảng *Mock settings* trong UI dùng endpoint này) |
| Header `x-mock-delay: off \| <ms>` | Tắt độ trễ / ép độ trễ cho 1 request |
| Header `x-mock-error-rate: 0..1` | Ép tỷ lệ lỗi 500 cho 1 request |

Lỗi 500 ngẫu nhiên **không** áp dụng cho `/auth/*` và `/config`.

## 2. Bảng mã lỗi

| HTTP | `error.code` | Khi nào | FE xử lý |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | Body sai schema, tên trùng... `details.fields = { field: message }` | Hiện lỗi dưới từng ô |
| 400 | `BOOKING_INVALID_TRANSITION` | Chuyển trạng thái đơn sai luồng | Toast + tải lại đơn |
| 401 | `AUTH_TOKEN_EXPIRED` | Access token hết hạn | Refresh **1 lần** rồi gửi lại request |
| 401 | `AUTH_TOKEN_REUSED` | Refresh token cũ bị dùng lại => thu hồi cả phiên | Đăng xuất, về `/login` |
| 401 | `AUTH_SESSION_REVOKED` | Phiên đã bị thu hồi / đăng xuất | Đăng xuất, về `/login` |
| 401 | `AUTH_UNAUTHENTICATED` | Không có / sai token | Đăng xuất, về `/login` |
| 401 | `AUTH_INVALID_CREDENTIALS` | Sai email/mật khẩu (chỉ ở `/auth/login`) | Hiện lỗi trên form |
| 403 | `FORBIDDEN` | Sai role | Chuyển về `/403` |
| 403 | `BOOKING_POLICY_VIOLATION` | Khách huỷ/dời khi còn < 2 tiếng | Toast + khoá nút |
| 404 | `NOT_FOUND` | Không tìm thấy | Trang `not-found` |
| 409 | `BOOKING_SLOT_TAKEN` | Slot đã có người đặt | Thông báo + tải lại slot, giữ lựa chọn cũ |
| 409 | `BOOKING_VERSION_CONFLICT` | Gửi `version` cũ | Thông báo + tải lại đơn, không tự gửi lại |
| 422 | `IDEMPOTENCY_KEY_MISMATCH` | Cùng `Idempotency-Key` nhưng body khác | Lỗi lập trình: sinh key mới |
| 429 | `RATE_LIMITED` | Quá nhiều request. `details.retryAfterSec` | Hiện thời gian chờ |
| 500 | `INTERNAL_ERROR` | Lỗi server (hoặc lỗi ngẫu nhiên của mock) | Khu vực lỗi hiện nút "Thử lại" |

## 3. Auth

### `POST /auth/login`
Body `{ email, password }` → `200 { user }` + set 2 cookie.
Lỗi: `400 VALIDATION_ERROR`, `401 AUTH_INVALID_CREDENTIALS`, `429 RATE_LIMITED` (sai quá 5 lần/phút, `details.retryAfterSec`).

### `POST /auth/refresh`
Đọc cookie `bk_rt` → `200 { user }` + cặp cookie mới.
**Rotation:** mỗi lần refresh cấp refresh token mới, token cũ hết hiệu lực. Gửi lại token cũ → `401 AUTH_TOKEN_REUSED`
và **thu hồi cả phiên** (mọi access token của phiên đó trả `401 AUTH_SESSION_REVOKED`).

### `POST /auth/logout`
Thu hồi phiên, xoá cookie. Luôn `200`.

### `GET /auth/me`
`200 User`.

## 4. Dịch vụ

```ts
Service = { id: number, name: string, description: string, durationMin: number, cleanupMin: number, price: number /* VNĐ */, active: boolean }
```

| Method | Path | Role | Mô tả |
|---|---|---|---|
| GET | `/services?active=true` | đã đăng nhập | Danh sách |
| GET | `/services/:id` | đã đăng nhập | Chi tiết |
| POST | `/services` | ADMIN | Tạo. Tên trùng → `400 VALIDATION_ERROR { fields: { name } }` |
| PUT | `/services/:id` | ADMIN | Sửa toàn bộ |
| PATCH | `/services/:id` | ADMIN | `{ active }` — bật/tắt nhanh |
| DELETE | `/services/:id` | ADMIN | Xoá |

Ràng buộc: `durationMin` 5–480 và là bội số của 5; `cleanupMin` 0–120; `price` 0–100.000.000.

## 5. Phòng / Nhân viên và giờ làm việc

```ts
WorkingDay = { weekday: 0..6 /* 0 = CN */, isOff: boolean, start: 'HH:mm', end: 'HH:mm', hasBreak: boolean, breakStart: 'HH:mm', breakEnd: 'HH:mm' }
Resource   = { id, name, type: 'STAFF' | 'ROOM', description, active, workingHours: WorkingDay[7] }
```

| Method | Path | Role | Mô tả |
|---|---|---|---|
| GET | `/resources?active=true` | đã đăng nhập | Danh sách |
| GET | `/resources/:id` | đã đăng nhập | Chi tiết |
| POST | `/resources` | ADMIN | Tạo (giờ làm mặc định T2–T7 08:00–18:00) |
| PUT | `/resources/:id` | ADMIN | Sửa `{ name, type, description, active }` |
| PATCH | `/resources/:id` | ADMIN | `{ active }` |
| DELETE | `/resources/:id` | ADMIN | Xoá (kèm ngày nghỉ riêng) |
| PUT | `/resources/:id/working-hours` | ADMIN | `{ days: WorkingDay[7] }` — lỗi trả theo path `days.3.end` |

## 6. Ngày nghỉ

```ts
Holiday = { id, date: 'YYYY-MM-DD', resourceId: number | null /* null = toàn cơ sở */, reason }
```

| Method | Path | Role |
|---|---|---|
| GET | `/holidays` | đã đăng nhập |
| POST | `/holidays` | ADMIN — trùng ngày → `400 VALIDATION_ERROR { fields: { date } }` |
| DELETE | `/holidays/:id` | ADMIN |

## 7. Khác

- `GET /stats` (ADMIN, STAFF): số liệu tổng quan.
- `GET /config`, `PATCH /config`: cấu hình mock (không cần đăng nhập — chỉ dùng khi phát triển).
