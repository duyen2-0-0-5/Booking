import { handler, ok, parseBody, HttpError } from '@/lib/mock/http'
import { getDb } from '@/lib/mock/store'
import { createSession, publicUser, setAuthCookies } from '@/lib/mock/auth'
import { LoginInputSchema } from '@/lib/schemas'

export const POST = handler({ auth: false, chaos: false }, async ({ req }) => {
  const input = await parseBody(req, LoginInputSchema)
  const db = getDb()
  const key = input.email.toLowerCase()

  // Rate limit: tối đa N lần sai / 60 giây cho mỗi email
  const windowStart = Date.now() - 60_000
  const attempts = (db.loginAttempts.get(key) ?? []).filter((t) => t > windowStart)
  if (attempts.length >= db.config.loginRateLimitPerMin) {
    const retryAfterSec = Math.ceil((attempts[0] + 60_000 - Date.now()) / 1000)
    throw new HttpError(429, 'RATE_LIMITED', 'Bạn thử đăng nhập quá nhiều lần', { retryAfterSec })
  }

  const user = db.users.find((u) => u.email === key)
  if (!user || user.password !== input.password) {
    db.loginAttempts.set(key, [...attempts, Date.now()])
    throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng')
  }
  db.loginAttempts.delete(key)

  const session = createSession(user.id)
  const res = ok({ user: publicUser(user) })
  await setAuthCookies(res, user, session, req.nextUrl.protocol === 'https:')
  return res
})
