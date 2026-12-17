import { expect, loginAs, setConfig, test } from './helpers'

test('token hết hạn giữa chừng: người dùng không bị đá ra, chỉ có 1 request refresh', async ({ browser, request }) => {
  await setConfig(request, { accessTokenTtlSec: 5 })
  const page = await loginAs(browser, 'admin')
  await page.goto('/admin/token-test')
  const again = page.getByRole('button', { name: /Gọi lại 5 API/ })
  await expect(again).toBeEnabled()
  await page.waitForTimeout(6000)

  const refresh: number[] = []
  const expired: string[] = []
  page.on('response', (r) => {
    if (r.url().endsWith('/auth/refresh')) refresh.push(r.status())
    else if (r.status() === 401) expired.push(r.url())
  })
  await again.click()
  await expect(page.locator('main li').filter({ hasText: /\d+ms/ })).toHaveCount(5)
  expect(expired.length).toBeGreaterThanOrEqual(2) // nhiều request cùng hết hạn...
  expect(refresh).toEqual([200]) // ...nhưng chỉ refresh đúng 1 lần
  await expect(page).toHaveURL(/\/admin\/token-test/)
})

test('Server Component gặp token hết hạn: client tự refresh rồi hiện dữ liệu', async ({ browser, request }) => {
  await setConfig(request, { accessTokenTtlSec: 5 })
  const page = await loginAs(browser, 'customer')
  await setConfig(request, { accessTokenTtlSec: 900 })
  await page.waitForTimeout(6000)
  await page.goto('/services')
  await expect(page.getByRole('heading', { name: 'Massage body đá nóng' })).toBeVisible()
  await expect(page).toHaveURL(/\/services/)
})

test('phân quyền: Customer vào /admin bị chuyển về /403, API cũng chặn', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  for (const path of ['/admin', '/admin/calendar', '/admin/services']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/403$/)
  }
  // proxy.ts chỉ là lớp ngoài, API phải tự kiểm tra
  for (const path of ['/reports/revenue?from=2026-12-01&to=2026-12-02', '/bookings/calendar?from=2026-12-01&to=2026-12-02']) {
    expect((await page.request.get(`/mock-api${path}`)).status()).toBe(403)
  }
})

test('Staff không vào được trang chỉ dành cho Admin', async ({ browser }) => {
  const page = await loginAs(browser, 'staff')
  await page.goto('/admin/services')
  await expect(page).toHaveURL(/\/403$/)
  await page.goto('/admin/bookings')
  await expect(page).toHaveURL(/\/admin\/bookings/)
})

test('chưa đăng nhập: về /login rồi quay lại đúng trang đang mở', async ({ page }) => {
  await page.goto('/my-bookings')
  await expect(page).toHaveURL(/\/login\?next=%2Fmy-bookings/)
})

test('đăng xuất ở 1 tab thì tab kia cũng đăng xuất', async ({ browser }) => {
  const a = await loginAs(browser, 'customer')
  const b = await a.context().newPage()
  await b.goto('/my-bookings')
  await expect(b.getByRole('tab', { name: 'Sắp tới' })).toBeVisible()
  await a.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(b).toHaveURL(/\/login/)
})
