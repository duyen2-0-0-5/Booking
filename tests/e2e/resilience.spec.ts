import type { Page } from '@playwright/test'
import { bookingUrl, expect, loginAs, overflowX, setConfig, test, vnDate } from './helpers'

const CUSTOMER_PAGES = ['/booking', bookingUrl(vnDate(2)), '/my-bookings', '/services']
const ADMIN_PAGES = ['/admin', '/admin/calendar', '/admin/bookings', '/admin/services', '/admin/resources', '/admin/holidays', '/admin/working-hours']

/** Bấm mọi nút "Thử lại" đang hiện cho tới khi hết */
async function retryUntilClean(page: Page) {
  const retry = page.locator('main').getByRole('button', { name: 'Thử lại' })
  await expect(async () => {
    if (await retry.count()) await retry.first().click()
    await page.waitForTimeout(200)
    expect(await retry.count()).toBe(0)
  }).toPass({ timeout: 30_000 })
}

for (const [who, pages] of [['customer', CUSTOMER_PAGES], ['admin', ADMIN_PAGES]] as const) {
  test(`lỗi 500 ở mọi API: trang của ${who} không trắng, chỉ khu vực lỗi hiện nút Thử lại`, async ({ browser, request }) => {
    test.setTimeout(120_000)
    const page = await loginAs(browser, who)
    const crashes: string[] = []
    page.on('pageerror', (e) => crashes.push(e.message))
    for (const path of pages) {
      await setConfig(request, { errorRate: 1 })
      await page.goto(path)
      await expect(page.locator('main h1'), path).toBeVisible()
      await expect(page.locator('main').getByRole('button', { name: 'Thử lại' }).first(), path).toBeVisible()
      await setConfig(request, { errorRate: 0.2 })
      await retryUntilClean(page)
      await expect(page.locator('main h1'), path).toBeVisible()
    }
    expect(crashes).toEqual([])
  })
}

test('360px: không tràn ngang, mọi nút trong luồng đặt lịch cao tối thiểu 44px', async ({ browser }) => {
  const page = await loginAs(browser, 'customer', { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })
  for (const path of ['/booking', '/booking?services=1&step=2', bookingUrl(vnDate(2)), '/my-bookings', '/services']) {
    await page.goto(path)
    await page.waitForLoadState('networkidle')
    expect(await overflowX(page), `${path} tràn ngang`).toBeLessThanOrEqual(0)
    const small = await page.locator('main button, main a, main label:has(input), header button').evaluateAll((els) =>
      els
        .map((el) => ({ el, r: el.getBoundingClientRect() }))
        .filter(({ r }) => r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44))
        .map(({ el, r }) => `${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)}`),
    )
    expect(small, path).toEqual([])
  }
})

test('trang không tồn tại hiện 404', async ({ page }) => {
  const res = await page.goto('/khong-co-trang-nay')
  expect(res!.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Không tìm thấy trang' })).toBeVisible()
})
