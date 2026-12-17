import { bookingUrl, expect, loginAs, pickFreeSlot, setConfig, test, vnDate, vnTime } from './helpers'

test('tranh chấp: 2 người đặt cùng 1 slot cùng lúc, 1 thành công, 1 thấy thông báo 409', async ({ browser }) => {
  // Cùng tài khoản ở 2 trình duyệt: giữ chỗ tính theo tài khoản, nên cả hai cùng đi được tới bước Xác nhận
  const [a, b] = await Promise.all([loginAs(browser, 'customer'), loginAs(browser, 'customer')])
  const date = vnDate(2)
  const slot = await pickFreeSlot(a, date)
  const time = vnTime(slot.start)
  const option = `[role=option][aria-label^="${time},"]`

  for (const page of [a, b]) {
    await page.goto(bookingUrl(date))
    await page.locator(option).click()
    await expect(page.getByText('Đang giữ chỗ cho bạn')).toBeVisible()
  }

  // Chặn cả 2 request lại, chỉ thả khi cả hai đã bấm => chắc chắn tới server cùng lúc
  let release = () => {}
  const bothReady = new Promise<void>((r) => (release = r))
  let waiting = 0
  const statuses: number[] = []
  for (const page of [a, b]) {
    await page.route('**/mock-api/bookings', async (route) => {
      if (++waiting === 2) release()
      await bothReady
      await route.continue()
    })
    page.on('response', (r) => new URL(r.url()).pathname === '/mock-api/bookings' && statuses.push(r.status()))
  }
  await Promise.all([a, b].map((p) => p.getByRole('button', { name: 'Xác nhận đặt lịch' }).click()))
  await expect.poll(() => statuses.length).toBe(2)
  expect(statuses.sort()).toEqual([201, 409])

  const aWon = await a.getByText('Đặt lịch thành công!').isVisible().catch(() => false)
  const winner = aWon ? a : b
  const loser = aWon ? b : a
  await expect(winner.getByText('Đặt lịch thành công!')).toBeVisible()
  await expect(loser.getByRole('alert').filter({ hasText: 'vừa có người khác đặt' })).toBeVisible()
  // Slot vừa mất bị khoá, dịch vụ và phòng vẫn giữ nguyên
  await expect(loser.locator(option)).toHaveAttribute('aria-disabled', 'true')
  expect(loser.url()).toContain('services=1&resource=1')
})

test('bấm Xác nhận 5 lần liên tiếp chỉ gửi 1 request', async ({ browser, request }) => {
  const page = await loginAs(browser, 'customer')
  const date = vnDate(2)
  const slot = await pickFreeSlot(page, date)
  await page.goto(bookingUrl(date))
  await page.locator(`[role=option][aria-label^="${vnTime(slot.start)},"]`).click()
  await expect(page.getByText('Đang giữ chỗ cho bạn')).toBeVisible()
  await setConfig(request, { latency: true })
  const keys: (string | undefined)[] = []
  page.on('request', (r) => r.method() === 'POST' && new URL(r.url()).pathname === '/mock-api/bookings' && keys.push(r.headers()['idempotency-key']))
  await page.locator('form button[type=submit]').evaluate((el: HTMLButtonElement) => {
    for (let i = 0; i < 5; i++) el.form!.requestSubmit()
  })
  await expect(page.getByText('Đặt lịch thành công!')).toBeVisible()
  expect(keys).toHaveLength(1)
})

test('mất phản hồi rồi bấm Thử lại: dùng lại key cũ, không tạo đơn thứ hai', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  const date = vnDate(2)
  const slot = await pickFreeSlot(page, date)
  await page.goto(bookingUrl(date))
  await page.locator(`[role=option][aria-label^="${vnTime(slot.start)},"]`).click()
  await expect(page.getByText('Đang giữ chỗ cho bạn')).toBeVisible()

  const keys: (string | undefined)[] = []
  let code = ''
  // Server đã tạo đơn nhưng phản hồi bị mất trên đường về
  await page.route('**/mock-api/bookings', async (route) => {
    keys.push(route.request().headers()['idempotency-key'])
    if (keys.length > 1) return route.continue()
    code = (await (await route.fetch()).json()).data.code
    await route.abort()
  })
  await page.getByRole('button', { name: 'Xác nhận đặt lịch' }).click()
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await expect(page.getByText('Đặt lịch thành công!')).toBeVisible()
  expect(keys[1]).toBe(keys[0])
  await expect(page.getByText(code).first()).toBeVisible()
})
