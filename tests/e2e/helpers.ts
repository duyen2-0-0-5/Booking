import { expect, test as base, type APIRequestContext, type Browser, type Page } from '@playwright/test'
import type { MockConfig } from '../../mock.config'
import type { Booking } from '../../lib/schemas'
import type { Slot } from '../../lib/slots'

export const RESOURCE = 1 // Phòng VIP 1: làm cả tuần
export const SERVICE = 1 // Cắt tóc tạo kiểu

/** Ngày theo giờ Việt Nam, cách hôm nay `offset` ngày */
export const vnDate = (offset: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(Date.now() + offset * 86_400_000))
export const vnTime = (iso: string) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso))

export async function setConfig(request: APIRequestContext, patch: Partial<MockConfig> & { reset?: boolean }) {
  const res = await request.patch('/mock-api/config', { data: patch })
  expect(res.ok(), 'Cần MOCK_ALLOW_CONFIG=true').toBeTruthy()
}

/** Mỗi test bắt đầu từ dữ liệu seed, không độ trễ, không lỗi ngẫu nhiên */
export const test = base.extend<{ cleanMock: void }>({
  cleanMock: [
    async ({ request }, use) => {
      await setConfig(request, { latency: false, errorRate: 0, accessTokenTtlSec: 900, pendingTtlSec: 900 })
      await setConfig(request, { reset: true })
      await use()
    },
    { auto: true },
  ],
})
export { expect }

/** Đăng nhập qua form, trong một browser context riêng (như một người dùng khác) */
export async function loginAs(browser: Browser, who: 'admin' | 'staff' | 'customer', options: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const page = await (await browser.newContext(options)).newPage()
  await page.goto('/login')
  // Nút tài khoản demo chỉ chạy sau khi hydrate => dùng nó cũng là chờ trang sẵn sàng
  await expect(async () => {
    await page.getByRole('button', { name: { admin: 'Admin', staff: 'Staff', customer: 'Customer' }[who] }).click()
    await expect(page.locator('#email')).toHaveValue(`${who}@demo.vn`, { timeout: 500 })
  }).toPass()
  await page.locator('button[type=submit]').click()
  await page.waitForURL((u) => !u.pathname.startsWith('/login'))
  return page
}

/** Giờ trống, lấy từ giữa danh sách */
export async function pickFreeSlot(page: Page, date: string): Promise<Slot> {
  const res = await page.request.get(`/mock-api/resources/${RESOURCE}/available-slots?date=${date}&serviceIds=${SERVICE}`)
  const slots = ((await res.json()).data.slots as Slot[]).filter((s) => s.available)
  expect(slots.length).toBeGreaterThan(0)
  return slots[Math.floor(slots.length / 2)]
}

export async function createBooking(page: Page, date: string): Promise<Booking> {
  const slot = await pickFreeSlot(page, date)
  const res = await page.request.post('/mock-api/bookings', {
    data: { resourceId: RESOURCE, serviceIds: [SERVICE], startAt: slot.start, note: '' },
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  })
  expect(res.status()).toBe(201)
  return (await res.json()).data
}

export const bookingUrl = (date: string) => `/booking?services=${SERVICE}&resource=${RESOURCE}&date=${date}&step=3`

export const overflowX = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
