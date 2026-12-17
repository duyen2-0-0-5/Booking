# Bloom Spa — Hệ thống đặt lịch

Bản hoàn chỉnh của lộ trình 5 ngày. Frontend Next.js chạy với Mock API viết sẵn trong cùng dự án.

Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · lucide-react · sonner · Zod + react-hook-form · Vitest · Playwright

## Chạy

```bash
pnpm install
cp .env.example .env.local
pnpm dev                                   # http://localhost:3000
```

Tài khoản demo (mật khẩu `123456`): `admin@demo.vn`, `staff@demo.vn`, `customer@demo.vn`. Hợp đồng API: [`MOCK_API.md`](./MOCK_API.md).

| Lệnh | Việc |
|---|---|
| `pnpm test` | Unit test: slot, state machine, hết hạn, báo cáo, timeline |
| `pnpm test:e2e` | Build rồi chạy Playwright (tự bật server ở cổng 3100). Lần đầu: `pnpm exec playwright install chromium`, hoặc đặt `CHROMIUM_PATH` trỏ tới Chromium có sẵn |
| `pnpm stress` | 20 request đặt cùng 1 slot. Cần server đang chạy (`BASE_URL`, `N` tuỳ chọn) |
| `pnpm check:bundle` | Trang khách không chứa code trang Admin. Chạy sau `pnpm build` |
| `pnpm lint` | Kiểm tra kiểu TypeScript |

## Tính năng

**Khách hàng**
- Đặt lịch 3 bước: dịch vụ, phòng/nhân viên, ngày giờ. Dịch vụ, nhân viên và ngày nằm trên URL nên F5 hay gửi link không mất.
- Giữ chỗ 5 phút. Bấm nhiều lần hoặc mất mạng giữa chừng vẫn chỉ tạo 1 đơn.
- Lịch hẹn của tôi: huỷ, dời lịch, đếm ngược hạn 2 tiếng theo giờ server.

**Admin / Nhân viên**
- Tổng quan: doanh thu theo ngày, tỷ lệ lấp đầy.
- Lịch theo ngày: kéo để dời giờ, tự cập nhật khi có thay đổi.
- Quản lý đơn: duyệt, hoàn thành, huỷ, không đến, lịch sử thay đổi.
- Chỉ Admin: dịch vụ, phòng & nhân viên, giờ làm việc, ngày nghỉ.

**Nền tảng**
- Cookie `httpOnly`, refresh token rotation, chỉ refresh 1 lần dù nhiều request hay nhiều tab cùng hết hạn.
- Xử lý lỗi theo `error.code`, toast, validate bằng Zod dùng chung giữa form và mock.
- Responsive từ 360px.

## Cấu trúc

```
app/
  (auth)/ (customer)/ (admin)/   trang theo vai trò, mỗi trang có loading.tsx, mỗi nhóm có error.tsx
  mock-api/                      Mock API (Route Handler)
components/
  ui/                            nút, ô nhập, modal, drawer...
  booking/ services/ customer/   phần của khách
  admin/                         bookings, calendar, dashboard, danh mục
lib/
  api-client.ts server-api.ts    cửa ngõ gọi API (trình duyệt / server)
  slots.ts booking-state.ts timeline.ts   nghiệp vụ thuần, có unit test
  live-updates.ts server-clock.ts         SSE/polling, giờ server
  mock/                          "database" trong bộ nhớ của mock
proxy.ts                         chặn route theo vai trò
tests/unit  tests/e2e  scripts/
```

## Mock settings

Nút tròn góc dưới phải: độ trễ, tỷ lệ lỗi 500, hạn access token, thời gian tự huỷ đơn chờ, seed lại dữ liệu. Ẩn bằng `NEXT_PUBLIC_SHOW_MOCK_PANEL=false`.

## Kết quả đo ở máy local (`next start`)

| Hạng mục | Kết quả |
|---|---|
| Playwright | 28/28 |
| Stress test | 20 request: 1 × 201, 19 × 409. 200 request: 1 × 201, 199 × 409 |
| Lighthouse mobile `/booking` | Performance 100, Accessibility 100 |
| Lighthouse mobile `/booking` bước chọn giờ | Performance 99, Accessibility 100 |
| JS tải ngay của `/booking` | 88 KB gzip, không có code Admin |

## Server hay Client Component

Nguyên tắc: mặc định là Server. Chỉ dùng `'use client'` khi cần state, effect, sự kiện hoặc API của trình duyệt.

**Server Component**

| Component | Vì sao |
|---|---|
| `app/**/page.tsx`, `layout.tsx`, `loading.tsx`, `not-found.tsx`, `403` | Đọc cookie, đặt metadata, dựng khung trang |
| `services/service-catalog` (`ServiceList`, `ResourceList`) | Chỉ để đọc. Lấy dữ liệu ở server, không gửi JS của danh sách xuống máy khách |
| `WizardWithData` (`/booking`), `CalendarData` (`/admin/calendar`) | Lấy dữ liệu lần đầu ở server, truyền xuống component client qua props |
| `customer/customer-header`, `logo`, `user-avatar` | Không có tương tác. Phần có tương tác tách thành 3 component lá |
| `skeletons`, `calendar-skeleton`, `ui/page-header` | Chỉ là giao diện tĩnh |

**Client Component**

| Component | Vì sao |
|---|---|
| `customer/customer-nav` | `usePathname` để tô đậm link đang mở |
| `customer/mobile-menu`, `logout-button` | State đóng/mở, sự kiện bấm |
| `admin/admin-shell` | `usePathname` + menu mobile |
| `login-form`, `admin/service-form`, `admin/resource-form` | react-hook-form |
| `booking/booking-wizard` | State các bước, giữ chỗ, gửi đơn |
| `booking/slot-picker`, `booking/date-strip` | Bàn phím, focus, tự tải lại |
| `booking/my-bookings` | Đếm ngược theo giờ server |
| `booking/{booking-drawer,cancel-modal,reschedule-modal}` | Hộp thoại, form |
| `admin/bookings/bookings-manager`, `admin/{services,resources,holidays}-manager`, `working-hours-editor`, `token-test` | Lọc, sửa, bật/tắt tại chỗ |
| `admin/calendar/{calendar-screen,timeline-board,booking-block}` | Kéo thả, vạch giờ chạy, cập nhật trực tiếp |
| `admin/dashboard/{dashboard,chart-card,revenue-chart}` | Tooltip, đổi biểu đồ/bảng, tự tải lại |
| `ui/{modal,drawer}`, `ui/field` | Focus trap, portal; context nối lỗi với ô nhập |
| `ui/server-retry`, `route-error`, `error.tsx` | Nút Thử lại (Next.js bắt buộc `error.tsx` là client) |
| `providers`, `mock-panel`, `mock-panel-body` | Toast, đồng bộ tab; bảng Mock chỉ tải khi mở |

**Dùng chung, không có `'use client'`:** `ui/{button,badge,card,states,pagination,confirm-dialog,switch}`, `booking/{stepper,step-services,step-resource,booking-summary,booking-success,status-badge}`, `booking-action-buttons`, `occupancy-chart`.
Chúng không có state riêng nên chạy ở phía nào là do nơi import. Nhận hàm qua props (`onChange`...) thì phải được import từ component client.

## Giới hạn

**Mock khi deploy lên Vercel**
- Dữ liệu nằm trong bộ nhớ của tiến trình. Trên Vercel, mỗi instance có bộ nhớ riêng và bị xoá khi instance tắt: đơn vừa tạo, phiên đăng nhập, cấu hình mock có thể mất hoặc khác nhau giữa 2 request.
- Vì vậy bản deploy chỉ để xem giao diện. **Kiểm thử tranh chấp phải chạy ở máy local** bằng `pnpm build && pnpm start`, nơi chỉ có 1 tiến trình.
- SSE cũng chỉ báo được thay đổi xảy ra trên cùng instance. FE vẫn tải lại khi quay lại tab.
- Đặt `MOCK_JWT_SECRET` riêng. **Không** bật `MOCK_ALLOW_CONFIG`: khi tắt, chỉ Admin đổi được cấu hình mock.
- Bản này chưa được deploy.

**Calendar**
- Kéo thả chỉ đổi giờ, không đổi phòng/nhân viên. Màn hình cảm ứng: mở đơn rồi bấm **Dời**.
- Đơn mẫu đang chờ duyệt tự hết hạn sau 15 phút. *Mock settings › Seed lại dữ liệu* để có đơn mới.

## Trả lời câu hỏi review

**1. Vì sao không lưu token trong `localStorage`?**
Mọi JavaScript trên trang đều đọc được `localStorage`, nên chỉ cần một lỗ hổng XSS hoặc một thư viện độc hại là token bị gửi đi nơi khác. Cookie `httpOnly` thì JavaScript không đọc được, trình duyệt tự gửi kèm request. XSS vẫn có thể gọi API ngay trong trang, nhưng không mang được token đi dùng chỗ khác. Đổi lại phải chống CSRF: ở đây dùng `SameSite=Lax`, request ghi đều là POST/PUT/PATCH/DELETE.

**2. 5 request cùng nhận 401 mà mỗi request tự refresh thì sao?**
Server dùng rotation: lần refresh đầu thành công và huỷ token cũ. Bốn lần sau gửi lại token cũ, server coi là token bị đánh cắp, trả `AUTH_TOKEN_REUSED` và thu hồi cả phiên. Người dùng bị đăng xuất dù không làm gì sai. Cách xử lý ở `lib/api-client.ts`: cả 5 request chờ chung 1 promise refresh, giữa các tab thì dùng Web Locks.

**3. Idempotency-Key sinh lúc nào, dùng lại khi nào?**
Sinh khi người dùng bấm Xác nhận. Gửi lại **cùng nội dung** sau lỗi mạng hoặc 500 thì dùng lại key cũ, vì có thể server đã tạo đơn mà phản hồi bị mất. Đổi nội dung (giờ, dịch vụ, ghi chú) hoặc đã nhận kết quả dứt khoát thì sinh key mới. Chỉ disable nút là không đủ: 2 lần Enter có thể chạy trước khi React kịp render lại nút, và disable không giúp gì khi mất phản hồi rồi thử lại, F5 hay 2 tab.

**4. Vì sao khoá nút Huỷ theo giờ server?**
Giờ máy có thể sai hoặc bị chỉnh. Máy chậm 3 tiếng thì nút vẫn mở khi đã quá hạn, bấm vào bị 403. Máy nhanh thì khoá oan. Lấy độ lệch từ header `Date` (`lib/server-clock.ts`) thì giao diện luôn khớp với quyết định của server. Server vẫn là nơi quyết định cuối cùng.

**5. Vì sao "kiểm tra trùng rồi ghi" không được có `await` ở giữa?**
JavaScript chạy đơn luồng nên một đoạn không có `await` chạy liền mạch tới hết. Có `await` ở giữa thì request khác chen vào, cũng thấy slot trống, và cả hai cùng ghi. Server thật có nhiều tiến trình nên cách này không còn đúng, phải để database đảm bảo: ràng buộc không chồng lấn (PostgreSQL `EXCLUDE USING gist` trên khoảng thời gian), hoặc transaction có khoá dòng của phòng/nhân viên (`SELECT ... FOR UPDATE`). Vi phạm thì trả `409`.

**6. `proxy.ts` chặn route rồi, server còn cần kiểm tra quyền không?**
Cần. Proxy chỉ quyết định có render **trang** hay không; ai cũng có thể gọi thẳng API bằng curl. Proxy ở đây cũng chỉ xác minh chữ ký token, không biết phiên đã bị thu hồi hay chưa. Vì vậy mọi route trong `app/mock-api` đi qua `handler({ roles })`. Proxy là để trải nghiệm tốt hơn, API mới là lớp bảo vệ.

**7. Chuyển từ mock sang API thật thì sửa file nào?**
- `.env`: `NEXT_PUBLIC_API_URL`. Mọi request đi qua `lib/api-client.ts` và `lib/server-api.ts`, cả hai đọc biến này.
- `lib/auth-token.ts`: nơi `proxy.ts` và layout xác minh token, phải khớp thuật toán và khoá của BE.
- Xoá `app/mock-api/`, `lib/mock/`, `mock.config.ts`, `components/mock-panel*.tsx`.
- Không phải sửa component, nếu BE tuân theo `MOCK_API.md`. BE **khác origin** thì cần thêm: CORS cho phép credentials, `Access-Control-Expose-Headers: Date`, và cookie phải đọc được ở domain của FE (cùng domain cha, hoặc dùng `rewrites` để đi chung origin) vì proxy và Server Component cần đọc nó.
