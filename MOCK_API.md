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
| `mock.config.ts` | Giá trị mặc định: độ trễ 200–1500ms, lỗi 500 ngẫu nhiên 5%, access token 15 phút, tự huỷ đơn chờ sau 15 phút |
| `PATCH /mock-api/config` | Đổi lúc chạy: `{ latency, errorRate, accessTokenTtlSec, pendingTtlSec, reset }` (bảng *Mock settings* trong UI dùng endpoint này). Production chỉ cho ADMIN, xem mục 11 |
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
| 409 | `RESOURCE_IN_USE` | Xoá phòng/nhân viên đã có đơn | Toast, gợi ý tắt nhận khách |
| 429 | `RATE_LIMITED` | Quá nhiều request. `details.retryAfterSec` | Hiện thời gian chờ |
| 500 | `INTERNAL_ERROR` | Lỗi server (hoặc lỗi ngẫu nhiên của mock) | Khu vực lỗi hiện nút "Thử lại" |
| — | `NETWORK_ERROR` | **Không do server trả về.** `lib/api-client.ts` tự sinh khi `fetch` thất bại (mất mạng, server không phản hồi) | Toast "Mất kết nối mạng" / khu vực lỗi hiện nút "Thử lại" |

Các mã `BOOKING_*` và `IDEMPOTENCY_KEY_MISMATCH` được chốt sẵn từ Ngày 1, endpoint tương ứng có từ Ngày 2–3.
Danh sách này phải khớp với `ERROR_CODES` trong `lib/api-types.ts`.

## 3. Auth

```ts
User = { id: number, email: string, name: string, role: 'ADMIN' | 'STAFF' | 'CUSTOMER' }
```

Token nằm trong cookie, **không** xuất hiện trong body. Mọi endpoint cần đăng nhập đều có thể trả
`401 AUTH_UNAUTHENTICATED`, `401 AUTH_TOKEN_EXPIRED`, `401 AUTH_SESSION_REVOKED`.

### `POST /auth/login`

Request:

```json
{ "email": "admin@demo.vn", "password": "123456" }
```

Response `200` + `Set-Cookie: bk_at`, `bk_rt`:

```json
{ "success": true, "data": { "user": { "id": 1, "email": "admin@demo.vn", "name": "Quản trị viên", "role": "ADMIN" } }, "error": null }
```

| Lỗi | Khi nào |
|---|---|
| `400 VALIDATION_ERROR` | Email sai định dạng, mật khẩu < 6 ký tự (`details.fields.email`, `details.fields.password`) |
| `401 AUTH_INVALID_CREDENTIALS` | Sai email hoặc mật khẩu |
| `429 RATE_LIMITED` | Sai từ 5 lần trong 60 giây với cùng email. `details.retryAfterSec` = số giây phải chờ |

### `POST /auth/refresh`

Request: không có body, server đọc cookie `bk_rt`.

Response `200` + cặp cookie **mới**:

```json
{ "success": true, "data": { "user": { "id": 1, "email": "admin@demo.vn", "name": "Quản trị viên", "role": "ADMIN" } }, "error": null }
```

**Refresh token rotation**
1. Mỗi phiên chỉ có **1** refresh token hợp lệ. Refresh thành công thì cấp token mới, token cũ hết hiệu lực ngay.
2. Gửi lại token cũ bị coi là token bị đánh cắp → `401 AUTH_TOKEN_REUSED` và **thu hồi cả phiên**:
   mọi access token của phiên đó sau đấy trả `401 AUTH_SESSION_REVOKED`.
3. Hệ quả cho FE: không được gọi refresh 2 lần song song với cùng cookie.

| Lỗi (đều xoá cookie) | Khi nào |
|---|---|
| `401 AUTH_UNAUTHENTICATED` | Không có, sai chữ ký hoặc hết hạn refresh token |
| `401 AUTH_TOKEN_REUSED` | Dùng lại refresh token cũ |
| `401 AUTH_SESSION_REVOKED` | Phiên đã đăng xuất / bị thu hồi |

Cookie `bk_at` cố ý sống lâu bằng refresh token (7 ngày), lâu hơn access token bên trong (15 phút): nhờ đó server đọc được
token hết hạn và trả `AUTH_TOKEN_EXPIRED` (cứu được bằng refresh) thay vì `AUTH_UNAUTHENTICATED` (buộc đăng xuất).

### `POST /auth/logout`

Request: không có body. Thu hồi phiên, xoá 2 cookie. Luôn `200`, kể cả khi chưa đăng nhập:

```json
{ "success": true, "data": { "loggedOut": true }, "error": null }
```

### `GET /auth/me`

Request: không có body. Response `200`:

```json
{ "success": true, "data": { "id": 1, "email": "admin@demo.vn", "name": "Quản trị viên", "role": "ADMIN" }, "error": null }
```

Lỗi: 3 mã `401` chung ở đầu mục, `404 NOT_FOUND` nếu tài khoản đã bị xoá.

## 4. Dịch vụ

```ts
Service = {
  id: number
  name: string          // 2–80 ký tự, không trùng
  description: string   // tối đa 300 ký tự
  durationMin: number   // phút, 5–480, bội số của 5
  cleanupMin: number    // phút dọn dẹp sau khi xong, 0–120
  price: number         // VNĐ, số nguyên, 0–100.000.000
  active: boolean       // false = khách không thấy
}
```

| Method | Path | Role | Mô tả |
|---|---|---|---|
| GET | `/services?active=true` | đã đăng nhập | Danh sách |
| GET | `/services/:id` | đã đăng nhập | Chi tiết |
| POST | `/services` | ADMIN | Tạo. Tên trùng → `400 VALIDATION_ERROR { fields: { name } }` |
| PUT | `/services/:id` | ADMIN | Sửa toàn bộ |
| PATCH | `/services/:id` | ADMIN | `{ active }` — bật/tắt nhanh |
| DELETE | `/services/:id` | ADMIN | Xoá |

## 5. Phòng / Nhân viên và giờ làm việc

```ts
WorkingDay = {
  weekday: 0 | 1 | 2 | 3 | 4 | 5 | 6   // 0 = Chủ nhật
  isOff: boolean                       // true = nghỉ cả ngày, các giờ bên dưới bị bỏ qua
  start: 'HH:mm'                       // giờ Việt Nam
  end: 'HH:mm'                         // phải sau start
  hasBreak: boolean
  breakStart: 'HH:mm'                  // giờ nghỉ phải nằm trong [start, end]
  breakEnd: 'HH:mm'
}

Resource = {
  id: number
  name: string                         // 2–60 ký tự, không trùng
  type: 'STAFF' | 'ROOM'
  description: string                  // tối đa 200 ký tự
  active: boolean
  workingHours: WorkingDay[]           // luôn đủ 7 phần tử
}
```

| Method | Path | Role | Mô tả |
|---|---|---|---|
| GET | `/resources?active=true` | đã đăng nhập | Danh sách |
| GET | `/resources/:id` | đã đăng nhập | Chi tiết |
| POST | `/resources` | ADMIN | Tạo (giờ làm mặc định T2–T7 08:00–18:00) |
| PUT | `/resources/:id` | ADMIN | Sửa `{ name, type, description, active }` |
| PATCH | `/resources/:id` | ADMIN | `{ active }` |
| DELETE | `/resources/:id` | ADMIN | Xoá (kèm ngày nghỉ riêng). Đã có đơn → `409 RESOURCE_IN_USE` |
| PUT | `/resources/:id/working-hours` | ADMIN | `{ days: WorkingDay[7] }` — lỗi trả theo path `days.3.end` |

## 6. Ngày nghỉ

```ts
Holiday = {
  id: number
  date: 'YYYY-MM-DD'          // ngày theo giờ Việt Nam
  resourceId: number | null   // null = toàn cơ sở
  reason: string              // 2–120 ký tự
}
```

| Method | Path | Role |
|---|---|---|
| GET | `/holidays` | đã đăng nhập |
| POST | `/holidays` | ADMIN — trùng ngày, ngày đã qua hoặc không có thật → `400 VALIDATION_ERROR { fields: { date } }` |
| DELETE | `/holidays/:id` | ADMIN |

**Quy tắc trùng ngày (chặn cả hai chiều):** trong cùng một ngày, nghỉ *toàn cơ sở* và nghỉ *riêng* không được cùng tồn tại.

| Đã có | Thêm | Kết quả |
|---|---|---|
| Toàn cơ sở | Riêng hoặc toàn cơ sở | `400`, `fields.date` |
| Riêng của #4 | Toàn cơ sở | `400`, `fields.date` nêu tên mục đang nghỉ riêng, phải xoá trước |
| Riêng của #4 | Riêng của #4 | `400`, `fields.date` |
| Riêng của #4 | Riêng của #5 | Cho phép |

Nhờ vậy mỗi phòng/nhân viên có tối đa 1 bản ghi nghỉ mỗi ngày, thuật toán tính slot không phải xử lý chồng lấn.

## 7. Đặt lịch

```ts
Booking = {
  id: number, code: string                 // "BK00012"
  customerId: number, customerName: string
  resourceId: number, resourceName: string
  services: { id, name, durationMin, cleanupMin, price }[]   // ảnh chụp lúc đặt
  totalPrice: number, totalDurationMin: number
  startAt: string, endAt: string           // ISO UTC, giờ phục vụ
  blockedUntil: string                     // endAt + thời gian dọn dẹp: khoảng chiếm chỗ thật
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW' | 'EXPIRED'
  version: number, note: string, createdAt: string, updatedAt: string
}
```

**Quy tắc thời lượng:** nhiều dịch vụ thì cộng dồn `durationMin`, còn `cleanupMin` lấy giá trị **lớn nhất** (chỉ dọn 1 lần sau khi xong).
Cả khối `thời lượng + dọn dẹp` phải nằm trong giờ làm, không đè lên giờ nghỉ và không chồng đơn khác.
Hai khoảng trùng nhau khi `newStart < existingEnd && newEnd > existingStart`, nên 9:00–10:00 và 10:00–11:00 **không** trùng.

### `GET /resources/:id/available-slots?date=2026-12-10&serviceIds=1,2[&excludeBookingId=9]`

`date` là ngày theo giờ Việt Nam, từ hôm nay đến 60 ngày tới. Bước 15 phút. Trả cả slot bị khoá kèm lý do:

```json
{
  "date": "2026-12-10", "closed": false, "open": "09:00", "close": "18:00", "breakStart": "12:00", "breakEnd": "13:30",
  "durationMin": 75, "cleanupMin": 10,
  "slots": [
    { "start": "2026-12-10T02:00:00.000Z", "end": "2026-12-10T03:15:00.000Z", "available": true },
    { "start": "2026-12-10T02:15:00.000Z", "end": "2026-12-10T03:30:00.000Z", "available": false, "reason": "TAKEN" }
  ]
}
```

- `reason`: `TAKEN` (đã có đơn / đang được người khác giữ), `BREAK`, `NOT_ENOUGH_TIME`, `PAST`.
- Ngày đóng cửa: `closed: true`, `closedReason`: `DAY_OFF` | `HOLIDAY` (kèm `holidayReason`) | `INACTIVE`.

### `POST /bookings`

Header bắt buộc `Idempotency-Key: <uuid>`. Body:

```json
{ "resourceId": 3, "serviceIds": [1, 2], "startAt": "2026-12-10T02:00:00Z", "note": "", "holdId": "tuỳ chọn" }
```

`201 Booking` (`PENDING`). Lỗi: `409 BOOKING_SLOT_TAKEN`, `400 VALIDATION_ERROR`, `422 IDEMPOTENCY_KEY_MISMATCH`.

- Cùng key + cùng body → trả **đúng response lần đầu** (kể cả response lỗi nghiệp vụ), kèm header `Idempotent-Replayed: true`, không tạo đơn mới.
- Cùng key + body khác → `422 IDEMPOTENCY_KEY_MISMATCH`. Key được nhớ 24 giờ, theo từng người dùng.
- Lỗi `500` ngẫu nhiên của mock xảy ra trước khi xử lý nên không gắn với key.

### `POST /bookings/hold` — giữ chỗ 5 phút

Body `{ resourceId, serviceIds, startAt }` → `201 { id, resourceId, startAt, blockedUntil, expiresAt, ttlSec: 300 }`.
Mỗi người chỉ giữ 1 chỗ: giữ chỗ mới thì chỗ cũ tự nhả. Slot đang giữ hiện `TAKEN` với người khác. Lỗi như `POST /bookings`.

### `DELETE /bookings/hold/:id`

Nhả chỗ. Luôn `200 { released: true }`.

## 8. Quản lý đơn

### Trạng thái

```
PENDING ──CONFIRM──> CONFIRMED ──COMPLETE──> COMPLETED
   │                     ├──────NO_SHOW───> NO_SHOW
   ├──CANCEL──> CANCELLED <──CANCEL──┘
   └──EXPIRE──> EXPIRED   (chỉ hệ thống)
```

Chuyển sai luồng → `400 BOOKING_INVALID_TRANSITION`. Bảng chuyển nằm ở `lib/booking-state.ts`, mock và FE dùng chung.

### `version` (optimistic locking)

Mỗi đơn có `version`, tăng 1 sau mỗi thay đổi. Request sửa đơn phải gửi `version` FE đang giữ. Khác với server →
`409 BOOKING_VERSION_CONFLICT`, `details: { currentVersion, currentStatus }`. Server kiểm tra `version` **trước** mọi luật khác.

### Giờ server

Mọi response có header `Date`. FE tính `độ lệch = Date(server) - Date.now()` và dùng độ lệch đó cho quy tắc 2 tiếng (`lib/server-clock.ts`).

> BE thật ở **khác origin** phải trả thêm `Access-Control-Expose-Headers: Date`, nếu không JS không đọc được header này.

### `GET /bookings`

| Tham số | Ý nghĩa |
|---|---|
| `scope` | `upcoming` (PENDING/CONFIRMED chưa kết thúc, gần nhất trước) hoặc `history` (phần còn lại, mới nhất trước) |
| `status`, `resourceId` | Lọc chính xác |
| `from`, `to` | Ngày theo giờ Việt Nam, gồm cả 2 đầu |
| `q` | Mã đơn hoặc tên khách |
| `page`, `pageSize` | Mặc định 1 và 10, `pageSize` tối đa 50 |

`200 { items: Booking[], total, page, pageSize }`. Khách chỉ thấy đơn của mình.

### `GET /bookings/:id`

`200 Booking`. Khách xem đơn của người khác → `404` (không để lộ là đơn có tồn tại).

### `POST /bookings/:id/transition`

```json
{ "action": "CANCEL", "version": 2, "reason": "Khách báo bận" }
```

| Quy tắc | Lỗi |
|---|---|
| Khách chỉ được `CANCEL` đơn của mình | `403 FORBIDDEN` |
| `version` cũ | `409 BOOKING_VERSION_CONFLICT` |
| Sai luồng | `400 BOOKING_INVALID_TRANSITION` |
| Khách huỷ khi còn dưới 2 tiếng | `403 BOOKING_POLICY_VIOLATION` |
| Admin/Staff huỷ mà thiếu `reason` (3–200 ký tự) | `400 VALIDATION_ERROR { fields: { reason } }` |

`200 Booking` (đã tăng `version`).

### `POST /bookings/:id/reschedule`

```json
{ "startAt": "2026-12-10T03:00:00Z", "version": 2 }
```

Giữ nguyên phòng/nhân viên, dịch vụ, giá và trạng thái. Giờ cũ của chính đơn không bị coi là kín.
Lỗi: như bảng trên, thêm `409 BOOKING_SLOT_TAKEN` và `400 VALIDATION_ERROR { fields: { startAt } }`.

### `GET /bookings/:id/logs`

`200 BookingLog[]`, mới nhất trước.

```ts
BookingLog = {
  id, bookingId, actorName: string
  actorRole: 'ADMIN' | 'STAFF' | 'CUSTOMER' | 'SYSTEM'
  action: 'CREATE' | 'CONFIRM' | 'COMPLETE' | 'CANCEL' | 'NO_SHOW' | 'EXPIRE' | 'RESCHEDULE'
  from: BookingStatus | null, to: BookingStatus
  reason: string
  oldStartAt?: string, newStartAt?: string   // chỉ khi RESCHEDULE
  at: string
}
```

### Đơn PENDING tự hết hạn

Đơn `PENDING` quá `pendingTtlSec` (mặc định 900 giây) tự chuyển `EXPIRED`, log ghi `actorRole: 'SYSTEM'`, slot được nhả.
Mock kiểm tra lười ở mỗi request và mỗi 5 giây khi có kết nối `/events`. BE thật nên dùng job định kỳ.

### `GET /bookings/calendar` (ADMIN, STAFF)

`?from=2026-12-10&to=2026-12-10&resourceIds=1,3&status=PENDING,CONFIRMED`

`from`, `to` bắt buộc, là ngày theo giờ Việt Nam, gồm cả 2 đầu, tối đa 31 ngày. `resourceIds`, `status` tuỳ chọn, phân cách bằng dấu phẩy.
`200 Booking[]` xếp theo giờ bắt đầu, không phân trang. Tham số sai → `400 VALIDATION_ERROR`.

## 9. Báo cáo (ADMIN, STAFF)

Cả hai API nhận `?from&to` (tối đa 92 ngày), **chỉ tính đơn `COMPLETED`**, nhóm theo ngày giờ Việt Nam của `startAt`.

### `GET /reports/revenue`

```json
{ "days": [{ "date": "2026-12-10", "revenue": 450000, "count": 1 }, { "date": "2026-12-11", "revenue": 0, "count": 0 }], "totalRevenue": 450000, "totalCount": 1 }
```

Ngày không có đơn vẫn có mặt với giá trị 0.

### `GET /reports/occupancy`

```json
[{ "resourceId": 3, "resourceName": "KTV Lan Anh", "servedMin": 320, "workingMin": 2250, "rate": 0.142 }]
```

- `servedMin`: tổng phút phục vụ, **không** gồm thời gian dọn dẹp.
- `workingMin`: phút làm việc theo lịch tuần hiện tại, đã trừ giờ nghỉ và ngày nghỉ.
- `rate` từ 0 đến 1. Xếp giảm dần theo `rate`.

## 10. Cập nhật thời gian thực

### `GET /events` (đã đăng nhập) — Server-Sent Events

| Event | Khi nào | `data` |
|---|---|---|
| `hello` | Vừa nối xong | `{ "at": "<giờ server ISO>" }` |
| `change` | Có đơn mới, đổi trạng thái, dời lịch, giữ/nhả chỗ, seed lại | như trên |

Chỉ là **tín hiệu**, không chứa dữ liệu đơn: client tự gọi lại API của mình nên phân quyền không đổi.
Server đóng kết nối sau khoảng 55 giây hoặc khi phiên bị thu hồi, `EventSource` tự nối lại.
Không nối được (kể cả `401`) thì FE chuyển sang polling 15 giây rồi thử nối lại. BE khác origin phải cho phép CORS kèm credentials.

## 11. Khác

- `GET /stats` (ADMIN, STAFF): số liệu tổng quan.
- `GET /config` (không cần đăng nhập): cấu hình mock hiện tại, kèm `editable: boolean`.
- `PATCH /config`: đổi cấu hình hoặc `{ "reset": true }` để seed lại dữ liệu.
  - `next dev`: ai cũng gọi được.
  - Production (`next start`, Vercel): chỉ **ADMIN**, còn lại trả `403 FORBIDDEN`.
  - Chạy E2E/stress test với `next start` ở máy local: đặt `MOCK_ALLOW_CONFIG=true`. Không bật trên bản deploy.
