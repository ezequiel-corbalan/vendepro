import { describe, it, expect } from 'vitest'
import { dbTime } from '../SyncBanner'

describe('SyncBanner · fechas de la base', () => {
  it('lee igual el formato de SQLite y el ISO: los dos son UTC', () => {
    expect(dbTime('2026-12-15 16:16:15')).toBe(Date.parse('2026-12-15T16:16:15.000Z'))
    expect(dbTime('2026-12-15T16:34:31.784Z')).toBeGreaterThan(dbTime('2026-12-15 16:16:15'))
  })
})
