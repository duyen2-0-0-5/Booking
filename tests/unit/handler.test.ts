import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { handler, ok } from '@/lib/mock/http'
import { POST as createHoliday } from '@/app/mock-api/holidays/route'
import { signToken } from '@/lib/auth-token'
import { createSession } from '@/lib/mock/auth'

const ctx = { params: Promise.resolve({}) }
const quiet = { 'x-mock-delay': 'off', 'x-mock-error-rate': '0' }

async function adminCookie() {
  const s = createSession(1)
  const token = await signToken({ typ: 'access', sub: 1, role: 'ADMIN', name: 'A', email: 'admin@demo.vn', sid: s.id, exp: Date.now() / 1000 + 60 })
  return `bk_at=${token}`
}

describe('handler()', () => {
  it('khai báo roles cùng auth: false => báo lỗi lập trình ngay, không âm thầm bỏ qua', () => {
    // @ts-expect-error TypeScript cũng chặn tổ hợp này
    expect(() => handler({ auth: false, roles: ['ADMIN'] }, () => ok(1))).toThrow(/roles/)
  })
  it('có roles mà chưa đăng nhập => 401', async () => {
    const res = await handler({ roles: ['ADMIN'] }, () => ok(1))(new NextRequest('http://x/', { headers: quiet }), ctx)
    expect(res.status).toBe(401)
  })
})

describe('POST /holidays — chặn trùng ngày hai chiều', () => {
  const post = async (date: string, resourceId: number | null) => {
    const req = new NextRequest('http://x/', { method: 'POST', headers: { ...quiet, cookie: await adminCookie() }, body: JSON.stringify({ date, resourceId, reason: 'test' }) })
    return (await createHoliday(req, ctx)).status
  }
  it('riêng rồi toàn cơ sở => 400; toàn cơ sở rồi riêng => 400; 2 resource khác nhau => được', async () => {
    expect(await post('2030-01-01', 4)).toBe(201)
    expect(await post('2030-01-01', null)).toBe(400)
    expect(await post('2030-01-01', 5)).toBe(201)
    expect(await post('2030-01-02', null)).toBe(201)
    expect(await post('2030-01-02', 4)).toBe(400)
  })
})
