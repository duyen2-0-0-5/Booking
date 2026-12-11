/**
 * "Database" trong bộ nhớ của Mock API.
 * Gắn vào globalThis để không bị mất dữ liệu khi Next.js hot reload module.
 */
import { mockConfig, type MockConfig } from '@/mock.config'
import type { Holiday, Resource, Service } from '@/lib/schemas'
import { seedHolidays, seedResources, seedServices, seedUsers, type UserRecord } from './seed'

export type SessionRecord = {
  id: string
  userId: number
  /** jti của refresh token HỢP LỆ duy nhất của phiên (rotation) */
  currentJti: string
  revoked: boolean
  revokedReason?: string
  createdAt: number
}

export type MockDb = {
  config: MockConfig
  users: UserRecord[]
  services: Service[]
  resources: Resource[]
  holidays: Holiday[]
  sessions: Map<string, SessionRecord>
  loginAttempts: Map<string, number[]>
  seq: { service: number; resource: number; holiday: number }
}

function createDb(): MockDb {
  const services = seedServices()
  const resources = seedResources()
  const holidays = seedHolidays()
  return {
    config: { ...mockConfig },
    users: seedUsers(),
    services,
    resources,
    holidays,
    sessions: new Map(),
    loginAttempts: new Map(),
    seq: {
      service: Math.max(...services.map((s) => s.id)),
      resource: Math.max(...resources.map((r) => r.id)),
      holiday: Math.max(0, ...holidays.map((h) => h.id)),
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
