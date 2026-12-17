/**
 * "Database" trong bộ nhớ của Mock API.
 * Gắn vào globalThis để không bị mất dữ liệu khi Next.js hot reload module.
 */
import { mockConfig, type MockConfig } from '@/mock.config'
import type { Booking, BookingLog, Holiday, Resource, Service } from '@/lib/schemas'
import { seedBookings, seedHolidays, seedResources, seedServices, seedUsers, type UserRecord } from './seed'

export type SessionRecord = {
  id: string
  userId: number
  /** jti của refresh token HỢP LỆ duy nhất của phiên (rotation) */
  currentJti: string
  revoked: boolean
  revokedReason?: string
  createdAt: number
}

export type IdempotencyRecord = {
  userId: number
  /** "dấu vân tay" của body — cùng key nhưng body khác => 422 */
  fingerprint: string
  status: number
  body: unknown
  createdAt: number
}

export type HoldRecord = {
  id: string
  userId: number
  resourceId: number
  startAt: string
  blockedUntil: string
  expiresAt: number
}

export type MockDb = {
  config: MockConfig
  users: UserRecord[]
  services: Service[]
  resources: Resource[]
  holidays: Holiday[]
  bookings: Booking[]
  bookingLogs: BookingLog[]
  idempotency: Map<string, IdempotencyRecord>
  holds: Map<string, HoldRecord>
  sessions: Map<string, SessionRecord>
  loginAttempts: Map<string, number[]>
  seq: { service: number; resource: number; holiday: number; booking: number; log: number }
}

function createDb(): MockDb {
  const services = seedServices()
  const resources = seedResources()
  const holidays = seedHolidays()
  const { bookings, logs } = seedBookings(services, resources)
  return {
    config: { ...mockConfig },
    users: seedUsers(),
    services,
    resources,
    holidays,
    bookings,
    bookingLogs: logs,
    idempotency: new Map(),
    holds: new Map(),
    sessions: new Map(),
    loginAttempts: new Map(),
    seq: {
      service: Math.max(...services.map((s) => s.id)),
      resource: Math.max(...resources.map((r) => r.id)),
      holiday: Math.max(0, ...holidays.map((h) => h.id)),
      booking: Math.max(0, ...bookings.map((b) => b.id)),
      log: Math.max(0, ...logs.map((l) => l.id)),
    },
  }
}

const g = globalThis as unknown as { __bookingMockDb?: MockDb }

export function getDb(): MockDb {
  g.__bookingMockDb ??= createDb()
  return g.__bookingMockDb
}

export function resetDb() {
  g.__bookingMockDb = createDb()
}

export function nextId(key: keyof MockDb['seq']): number {
  const db = getDb()
  db.seq[key] += 1
  return db.seq[key]
}
