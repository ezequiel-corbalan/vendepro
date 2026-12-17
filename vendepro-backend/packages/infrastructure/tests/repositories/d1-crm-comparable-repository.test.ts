import { describe, it, expect, beforeEach } from 'vitest'
import { Miniflare } from 'miniflare'
import { D1CrmComparableRepository } from '../../src/repositories/d1-crm-comparable-repository'

// Columnas que lee el repo (migraciones 000, 018, 038).
const SCHEMA = [
  `CREATE TABLE sold_properties (id TEXT PRIMARY KEY, org_id TEXT, property_type TEXT, neighborhood TEXT, address_approx TEXT,
    covered_area REAL, total_area REAL, semi_area REAL, rooms INTEGER, bathrooms INTEGER, parking INTEGER,
    listing_price_usd REAL, closing_price_usd REAL, closed_at TEXT, photos_json TEXT)`,
  `CREATE TABLE properties (id TEXT PRIMARY KEY, org_id TEXT, address TEXT, neighborhood TEXT, property_type TEXT, size_m2 REAL,
    covered_m2 REAL, rooms INTEGER, bathrooms INTEGER, parking_spaces INTEGER, antiquity_years INTEGER, asking_price REAL,
    currency TEXT, sold_price REAL, sold_date TEXT, cover_photo TEXT, commercial_stage TEXT, operation_type_id INTEGER, updated_at TEXT)`,
]

describe('D1CrmComparableRepository', () => {
  let db: D1Database
  let repo: D1CrmComparableRepository
  const prop = (o: Record<string, unknown>) => {
    const row = { org_id: 'o1', address: 'Calle Uno 1234', asking_price: 200000, currency: 'USD', commercial_stage: 'vendida', operation_type_id: 1, updated_at: '2026-12-01', ...o }
    const k = Object.keys(row)
    return db.prepare(`INSERT INTO properties (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).bind(...Object.values(row)).run()
  }

  beforeEach(async () => {
    const mf = new Miniflare({ d1Databases: { DB: ':memory:' }, modules: true, script: 'export default {}' })
    db = await mf.getD1Database('DB')
    for (const s of SCHEMA) await db.prepare(s).run()
    repo = new D1CrmComparableRepository(db)
  })

  it('una vendida usa su precio y su fecha de venta, no el publicado ni la última edición', async () => {
    await prop({ id: 'p1', sold_price: 185000, sold_date: '2026-09-10' })
    const [c] = await repo.findCandidates('o1', 'venta')
    expect(c).toMatchObject({ price: 200000, closing_price_usd: 185000, closed_at: '2026-09-10' })
  })

  it('sin precio de venta cargado no inventa el cierre', async () => {
    await prop({ id: 'p1' })
    const [c] = await repo.findCandidates('o1', 'venta')
    expect(c).toMatchObject({ price: 200000, closing_price_usd: null, closed_at: null })
  })

  it('junta cierres reales y vendidas, sólo de la organización y de la operación', async () => {
    await db.prepare(`INSERT INTO sold_properties (id, org_id, closing_price_usd, photos_json) VALUES ('s1','o1',100000,'["https://f.test/1.jpg"]'), ('s2','o2',1,'[]')`).run()
    await prop({ id: 'p1' })
    await prop({ id: 'ajena', org_id: 'o2' })
    await prop({ id: 'en-venta', commercial_stage: 'publicada' })
    await prop({ id: 'alquilada', operation_type_id: 2, currency: 'ARS', asking_price: 900000 })
    const venta = await repo.findCandidates('o1', 'venta')
    expect(venta.map((c) => c.id).sort()).toEqual(['p1', 's1'])
    expect(venta.find((c) => c.id === 's1')!.image_url).toBe('https://f.test/1.jpg')
    const alq = await repo.findCandidates('o1', 'alquiler')
    expect(alq).toHaveLength(1)
    expect(alq[0]).toMatchObject({ id: 'alquilada', currency: 'ARS', price: 900000, closing_price_usd: null })
  })

  it('findProperty no cruza organizaciones y no da cierre a una propiedad en venta', async () => {
    await prop({ id: 'p1', commercial_stage: 'publicada', sold_price: 1 })
    expect(await repo.findProperty('o2', 'p1')).toBeNull()
    expect(await repo.findProperty('o1', 'p1')).toMatchObject({ sold: false, operation: 'venta', closing_price_usd: null, price: 200000 })
  })
})
