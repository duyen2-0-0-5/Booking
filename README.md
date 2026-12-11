<<<<<<< HEAD

=======
# Ngày 1 — Mock API, Auth an toàn, phân quyền route, CRUD Admin

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · lucide-react · sonner (toast) · Zod + react-hook-form

## Chạy

```bash
pnpm install     # hoặc npm install
pnpm dev         # http://localhost:3000
```

Tài khoản demo (mật khẩu `123456`): `admin@demo.vn`, `staff@demo.vn`, `customer@demo.vn`.

Nút tròn **Mock settings** ở góc dưới phải: bật/tắt độ trễ, tỷ lệ lỗi 500, hạn access token (10 giây / 1 phút / 15 phút), seed lại dữ liệu.

## Đã làm

**Bắt buộc**
- Mock API bằng Route Handlers `app/mock-api/**`, store trong bộ nhớ gắn `globalThis` (`lib/mock/store.ts`), seed 3 user, 5 phòng/nhân viên, 8 dịch vụ.
- Kiểu dữ liệu + Zod dùng chung cho mock và FE: `lib/schemas.ts`.
- `mock.config.ts` + header `x-mock-delay`, `x-mock-error-rate` + `PATCH /mock-api/config`.
- Hợp đồng API: [`MOCK_API.md`](./MOCK_API.md).
- Auth: login/refresh/logout, cookie `httpOnly` + `SameSite=Lax`, **refresh token rotation**, dùng lại token cũ → `401 AUTH_TOKEN_REUSED` + thu hồi cả phiên.
- Route Groups `(auth)`, `(customer)`, `(admin)` với layout riêng.
- `proxy.ts`: chưa đăng nhập → `/login?next=...`, sai role → `/403`; `next` được kiểm tra là đường dẫn nội bộ (`safeNextPath`).
- `lib/api-client.ts`: 5 request cùng nhận `401 AUTH_TOKEN_EXPIRED` → **chỉ 1** request refresh (promise dùng chung + `authEpoch` + khoá chéo tab `navigator.locks`).
- Đồng bộ nhiều tab bằng `BroadcastChannel` (`lib/auth-sync.ts`).
- CRUD Admin: Dịch vụ, Phòng/Nhân viên, Giờ làm theo thứ, Ngày nghỉ. Validate bằng Zod, lỗi `400 VALIDATION_ERROR` của server hiện dưới từng ô. Giá theo `Intl.NumberFormat('vi-VN')`.

**Nâng cao**
- Optimistic update khi bật/tắt active (`lib/use-optimistic-toggle.ts`): mock lỗi thì rollback + toast.

## Nghiệm thu

| Kiểm tra | Cách làm |
|---|---|
| 3 role | Đăng nhập lần lượt 3 tài khoản. Customer gõ `/admin/services` → `/403`. Staff gõ `/admin/services` → `/403` (staff chỉ vào được `/admin`). |
| Không có token trong JS | DevTools › Application › Local Storage trống; Cookies `bk_at`, `bk_rt` có cờ `HttpOnly`. |
| Refresh 1 lần | Mock settings → hạn token **10 giây** → vào `/admin` → chờ > 10s → "Gọi lại 5 API cùng lúc". Network chỉ có **1** `/auth/refresh`. |
| Đa tab | Mở 2 tab, đăng xuất ở tab 1 → tab 2 tự về `/login`. |
| Rollback | Mock settings → lỗi 50% → bật/tắt dịch vụ vài lần. |

## Cấu trúc

```
app/
  (auth)/login            Đăng nhập
  (customer)/services     Danh mục dịch vụ (customer)
  (admin)/admin/...       Tổng quan, Dịch vụ, Phòng & NV, Giờ làm, Ngày nghỉ
  mock-api/...            Mock API (Route Handlers)
  403/
components/ui             Button, Field, Modal, Switch, Badge, states...
lib/
  api-client.ts           Lớp gọi API duy nhất
  auth-token.ts           Ký/kiểm token HMAC (dùng chung mock + proxy)
  schemas.ts              Zod schema dùng chung
  mock/                   store, seed, http helpers, auth
proxy.ts
mock.config.ts
```
>>>>>>> 2531cbc (Initial commit: day1 project)
