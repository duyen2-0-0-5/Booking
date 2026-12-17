import { bookingUrl, createBooking, expect, loginAs, RESOURCE, SERVICE, setConfig, test, vnDate, vnTime } from './helpers'
import type { Booking } from '../../lib/schemas'
import type { Slot } from '../../lib/slots'

/** Các lỗi đã từng xảy ra. Mỗi test giữ cho một lỗi không quay lại. */

const free = '[role=option][aria-disabled=false]'
const serverError = { status: 500, json: { success: false, data: null, error: { code: 'INTERNAL_ERROR', message: 'Lỗi' } } }

test('đổi ngày mà API lỗi: không hiện giờ của ngày cũ dưới tên ngày mới', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  await page.goto(bookingUrl(vnDate(2)))
  await expect(page.locator(free).first()).toBeVisible()
  await page.route('**/available-slots**', (r) => r.fulfill(serverError))
  await page.getByRole('radio').nth(3).click()
  await expect(page.getByText('Không tải được dữ liệu')).toBeVisible()
  await expect(page.locator(free)).toHaveCount(0)
  await page.unroute('**/available-slots**')
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await expect(page.locator(free).first()).toBeVisible()
})

test('bấm nhanh 2 giờ, request đầu tới chậm: server giữ đúng giờ đang chọn', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  const other = await loginAs(browser, 'staff')
  const date = vnDate(3)
  await page.goto(bookingUrl(date))
  let n = 0
  await page.route('**/bookings/hold', async (r) => {
    await new Promise((z) => setTimeout(z, n++ ? 0 : 700))
    await r.continue()
  })
  const [a, b] = [page.locator(free).nth(2), page.locator(free).nth(14)]
  const labels = [(await a.innerText()).trim(), (await b.innerText()).trim()]
  await a.click()
  await b.click()
  await expect(page.getByText('Đang giữ chỗ cho bạn')).toBeVisible()
  const { data } = await (await other.request.get(`/mock-api/resources/${RESOURCE}/available-slots?date=${date}&serviceIds=${SERVICE}`)).json()
  const at = (label: string) => (data.slots as Slot[]).find((s) => vnTime(s.start) === label)
  expect(at(labels[0])?.available).toBe(true)
  expect(at(labels[1])?.reason).toBe('TAKEN')
})

test('đổi ngày khi request giữ chỗ chưa xong: không để slot bị khoá oan', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  const other = await loginAs(browser, 'staff')
  const taken = async () => {
    const { data } = await (await other.request.get(`/mock-api/resources/${RESOURCE}/available-slots?date=${vnDate(3)}&serviceIds=${SERVICE}`)).json()
    return (data.slots as Slot[]).filter((s) => s.reason === 'TAKEN').length
  }
  const before = await taken()
  await page.goto(bookingUrl(vnDate(3)))
  await page.route('**/bookings/hold', async (r) => {
    await new Promise((z) => setTimeout(z, 500))
    await r.continue()
  })
  const released = page.waitForResponse((r) => r.request().method() === 'DELETE' && r.url().includes('/bookings/hold/'))
  await page.locator(free).nth(5).click()
  await page.getByRole('radio').nth(5).click()
  await released
  expect(await taken()).toBe(before)
})

test('mất phản hồi, hết giờ giữ chỗ rồi mới Thử lại: vẫn cùng key, chỉ 1 đơn', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  await page.route('**/bookings/hold', async (r) => {
    const res = await r.fetch()
    const json = await res.json()
    json.data.ttlSec = 2
    await r.fulfill({ response: res, json })
  })
  const keys: string[] = []
  await page.route('**/mock-api/bookings', async (r) => {
    if (r.request().method() !== 'POST') return r.continue()
    keys.push(r.request().headers()['idempotency-key'])
    if (keys.length > 1) return r.continue()
    await r.fetch() // server đã tạo đơn nhưng phản hồi bị mất
    await r.abort()
  })
  await page.goto(bookingUrl(vnDate(4)))
  await page.locator(free).nth(4).click()
  await page.getByRole('button', { name: 'Xác nhận đặt lịch' }).click()
  await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible()
  await expect(page.getByText('Đang giữ chỗ cho bạn')).toHaveCount(0)
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await expect(page.getByRole('heading', { name: /thành công/i })).toBeVisible()
  expect(keys).toHaveLength(2)
  expect(keys[0]).toBe(keys[1])
})

test('chọn tối đa 5 dịch vụ', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  await page.goto('/booking')
  const items = page.locator('label:has(input[type=checkbox])')
  for (let i = 0; i < 6; i++) await items.nth(i).click()
  await expect(page.getByText('Mỗi đơn chọn tối đa 5 dịch vụ')).toBeVisible()
  await expect(page.locator('input[type=checkbox]:checked')).toHaveCount(5)
})

test('dịch vụ bị tắt khi khách đang chọn giờ: tự bỏ khỏi đơn', async ({ browser }) => {
  const admin = await loginAs(browser, 'admin')
  const page = await loginAs(browser, 'customer')
  await page.goto(bookingUrl(vnDate(3)).replace(`services=${SERVICE}`, `services=${SERVICE},4`))
  await expect(page.locator(free).first()).toBeVisible()
  await admin.request.patch('/mock-api/services/4', { data: { active: false } })
  await page.locator(free).nth(3).click()
  await expect(page.getByText('Một số dịch vụ không còn khả dụng')).toBeVisible()
  await expect(page).toHaveURL(/services=1&/)
})

test('bảng đơn: trang vượt quá và bộ lọc sai trên URL không làm hỏng trang, tìm không dấu', async ({ browser }) => {
  const page = await loginAs(browser, 'admin')
  const rows = page.locator('tbody tr')
  await page.goto('/admin/bookings?page=999')
  await expect(rows.first()).toBeVisible()
  await page.goto('/admin/bookings?page=abc&status=SAI&from=xx')
  await expect(rows).toHaveCount(10)
  await page.locator('#f-q').fill('nguyen')
  await expect(page).toHaveURL(/q=nguyen/)
  await expect(rows.first()).toContainText('Nguyễn')
})

test('huỷ đơn cuối cùng của trang 2: quay về trang 1, không báo chưa có lịch hẹn', async ({ browser }) => {
  const page = await loginAs(browser, 'customer')
  const list = async () => (await (await page.request.get('/mock-api/bookings?scope=upcoming&pageSize=50')).json()).data as { items: Booking[]; total: number }
  for (let t = (await list()).total; t < 7; t++) await createBooking(page, vnDate(6))
  for (const b of (await list()).items.slice(7).reverse()) await page.request.post(`/mock-api/bookings/${b.id}/transition`, { data: { action: 'CANCEL', version: b.version } })
  await page.goto('/my-bookings')
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.getByText('Trang 2/2')).toBeVisible()
  await page.getByRole('button', { name: 'Huỷ', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Huỷ đơn' }).click()
  await expect(page.getByText('Trang 1/1')).toBeVisible()
})

test('Customer đăng nhập bằng link cũ của Admin: về trang của mình, không vào /403', async ({ page }) => {
  await page.goto('/admin/services')
  await expect(async () => {
    await page.getByRole('button', { name: 'Customer' }).click()
    await expect(page.locator('#email')).toHaveValue('customer@demo.vn', { timeout: 500 })
  }).toPass()
  await page.locator('button[type=submit]').click()
  await expect(page).toHaveURL(/\/booking/)
})

test('giờ làm: xoá trống ô giờ rồi cho nghỉ cả ngày vẫn lưu được', async ({ browser }) => {
  const page = await loginAs(browser, 'admin')
  await page.goto('/admin/working-hours?resource=2')
  await page.getByLabel('Giờ mở Thứ ba').fill('')
  await page.getByRole('switch', { name: 'Thứ ba làm việc' }).click()
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('Đã lưu giờ làm việc')).toBeVisible()
})

test('mock từ chối: quá 60 ngày, ngày nghỉ đã qua, xoá phòng đang có đơn', async ({ browser, request }) => {
  await setConfig(request, { errorRate: 0 })
  const page = await loginAs(browser, 'admin')
  const post = (path: string, data: object) => page.request.post(`/mock-api${path}`, { data, headers: { 'Idempotency-Key': crypto.randomUUID() } })
  expect((await post('/bookings', { resourceId: RESOURCE, serviceIds: [SERVICE], startAt: `${vnDate(90)}T03:00:00Z`, note: '' })).status()).toBe(400)
  expect((await post('/holidays', { date: '2020-01-01', resourceId: null, reason: 'Thử' })).status()).toBe(400)
  expect((await post('/holidays', { date: `${vnDate(0).slice(0, 4)}-02-31`, resourceId: null, reason: 'Thử' })).status()).toBe(400)
  const del = await page.request.delete(`/mock-api/resources/${RESOURCE}`)
  expect(del.status()).toBe(409)
  expect((await del.json()).error.code).toBe('RESOURCE_IN_USE')
})
