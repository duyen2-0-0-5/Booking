import { createBooking, expect, loginAs, setConfig, test, vnDate, vnTime } from './helpers'

test('xung đột: 2 Admin sửa cùng 1 đơn, người sau thấy thông báo và không gửi lại', async ({ browser }) => {
  const [a, b, customer] = await Promise.all([loginAs(browser, 'admin'), loginAs(browser, 'staff'), loginAs(browser, 'customer')])
  const { code } = await createBooking(customer, vnDate(2))
  for (const p of [a, b]) await p.goto(`/admin/bookings?q=${code}`)

  // B mở sẵn hộp thoại Huỷ khi đơn còn PENDING
  await b.getByRole('button', { name: `Huỷ ${code}` }).filter({ visible: true }).click()
  await b.locator('#cancel-reason').fill('Khách báo bận')
  await a.getByRole('button', { name: `Duyệt ${code}` }).filter({ visible: true }).click()
  await expect(a.getByText('Đã duyệt đơn')).toBeVisible()

  const sent: number[] = []
  b.on('response', (r) => r.url().includes('/transition') && sent.push(r.status()))
  await b.locator('button[form=cancel-form]').click()
  await expect(b.getByText('Đơn vừa được người khác cập nhật')).toBeVisible()
  await expect(b.getByRole('dialog')).toHaveCount(0)
  await expect(b.getByText('Đã xác nhận').filter({ visible: true }).first()).toBeVisible()
  await b.waitForTimeout(1000)
  expect(sent).toEqual([409])
})

test('đơn quá hạn: Calendar tự chuyển Hết hạn và trang đặt lịch thấy slot trống lại, không F5', async ({ browser, request }) => {
  const [admin, customer] = await Promise.all([loginAs(browser, 'admin'), loginAs(browser, 'customer')])
  const date = vnDate(2)
  const b = await createBooking(customer, date)
  await admin.goto(`/admin/calendar?date=${date}`)
  await expect(admin.locator(`[data-booking=${b.code}]`)).toHaveAttribute('data-status', 'PENDING')
  await customer.goto(`/booking?services=1&resource=${b.resourceId}&date=${date}&step=3`)
  const option = customer.locator(`[role=option][aria-label^="${vnTime(b.startAt)},"]`)
  await expect(option).toHaveAttribute('aria-disabled', 'true')

  await setConfig(request, { pendingTtlSec: 5 })
  await expect(admin.locator(`[data-booking=${b.code}]`)).toHaveAttribute('data-status', 'EXPIRED', { timeout: 20_000 })
  await expect(option).toHaveAttribute('aria-disabled', 'false')
})

test('Calendar: copy URL sang tab khác giữ nguyên bộ lọc', async ({ browser }) => {
  const page = await loginAs(browser, 'admin')
  await page.goto('/admin/calendar')
  await page.getByRole('button', { name: 'Hoàn thành', exact: true }).click()
  await page.getByRole('button', { name: 'KTV Lan Anh', exact: true }).click()
  await expect(page).toHaveURL(/status=COMPLETED&resources=3/)
  const tab = await page.context().newPage()
  await tab.goto(page.url())
  await expect(tab.locator('[data-resource]')).toHaveCount(1)
  await expect(tab.getByRole('button', { name: 'KTV Lan Anh', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('Calendar: kéo đơn để dời giờ, Hoàn tác trả về giờ cũ', async ({ browser }) => {
  const [admin, customer] = await Promise.all([loginAs(browser, 'admin', { viewport: { width: 1600, height: 900 } }), loginAs(browser, 'customer')])
  const date = vnDate(50) // ngày xa, không có đơn mẫu
  const b = await createBooking(customer, date)
  await admin.goto(`/admin/calendar?date=${date}`)
  const block = admin.locator(`[data-booking=${b.code}]`)
  await expect(block).toBeVisible()
  const box = (await block.boundingBox())!
  const perMin = box.width / b.totalDurationMin
  await admin.mouse.move(box.x + 8, box.y + 20)
  await admin.mouse.down()
  await admin.mouse.move(box.x + 8 - 60 * perMin, box.y + 20, { steps: 8 })
  await admin.mouse.up()
  const before = vnTime(b.startAt)
  const after = vnTime(new Date(Date.parse(b.startAt) - 3_600_000).toISOString())
  await expect(admin.getByText('Đã dời lịch')).toBeVisible()
  await expect(block).toHaveAttribute('aria-label', new RegExp(`${after} đến`))
  await admin.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect(block).toHaveAttribute('aria-label', new RegExp(`${before} đến`))
})
