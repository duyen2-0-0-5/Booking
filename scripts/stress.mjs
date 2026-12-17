/**
 * Stress test: bắn đồng thời N request đặt cùng 1 slot, mỗi request 1 Idempotency-Key riêng.
 * Kỳ vọng: đúng 1 request 201, còn lại 409 BOOKING_SLOT_TAKEN.
 *
 *   pnpm build && pnpm start         # terminal 1
 *   pnpm stress                      # terminal 2  (BASE_URL, N tuỳ chọn)
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:3000'
const N = Number(process.env.N ?? 20)
const API = `${BASE}/mock-api`
const RESOURCE = 1
const SERVICES = [1]
// Bỏ qua lỗi 500 ngẫu nhiên của mock để chỉ đo tranh chấp. Độ trễ ngẫu nhiên vẫn giữ: request đến xen kẽ như thật.
const headers = { 'Content-Type': 'application/json', 'x-mock-error-rate': '0' }

async function json(res) {
  const body = await res.json()
  if (!body.success) throw new Error(`${res.status} ${body.error.code}: ${body.error.message}`)
  return body.data
}

const login = await fetch(`${API}/auth/login`, { method: 'POST', headers, body: JSON.stringify({ email: 'customer@demo.vn', password: '123456' }) })
await json(login)
headers.Cookie = login.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ')

const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(Date.now() + 3 * 86_400_000))
const day = await json(await fetch(`${API}/resources/${RESOURCE}/available-slots?date=${date}&serviceIds=${SERVICES}`, { headers }))
const slot = day.slots.find((s) => s.available)
if (!slot) throw new Error(`Ngày ${date} đã kín, hãy seed lại dữ liệu`)

const t0 = performance.now()
const results = await Promise.all(
  Array.from({ length: N }, async () => {
    const res = await fetch(`${API}/bookings`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify({ resourceId: RESOURCE, serviceIds: SERVICES, startAt: slot.start, note: '' }),
    })
    const body = await res.json()
    return `${res.status} ${body.success ? body.data.code : body.error.code}`
  }),
)
const count = (p) => results.filter((r) => r.startsWith(p)).length
const ok = count('201') === 1 && count('409 BOOKING_SLOT_TAKEN') === N - 1
console.log(`${N} request đặt slot ${slot.start} trong ${Math.round(performance.now() - t0)}ms`)
console.log(`  201: ${count('201')}   409: ${count('409')}   khác: ${N - count('201') - count('409')}`)
console.log(ok ? 'ĐẠT' : `KHÔNG ĐẠT: ${JSON.stringify(results)}`)
process.exit(ok ? 0 : 1)
