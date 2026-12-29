import { describe, it, expect } from 'vitest'
import { sanitizeRentalData, defaultCurrencyFor } from '../../src/domain/value-objects/appraisal-rental-data'
import { Appraisal } from '../../src/domain/entities/appraisal'

const base = {
  id: 'a1', org_id: 'o1', agent_id: 'u1',
  property_address: 'Calle Ejemplo 1234', neighborhood: 'Villa Urquiza', city: 'Buenos Aires',
  property_type: 'departamento',
  covered_area: null, total_area: null, semi_area: null, weighted_area: null,
  strengths: null, weaknesses: null, opportunities: null, threats: null, publication_analysis: null,
  suggested_price: null, test_price: null, expected_close_price: null, usd_per_m2: null,
  lead_id: null, status: 'draft' as const, public_slug: null,
}

describe('sanitizeRentalData', () => {
  it('conserva los datos válidos y descarta claves desconocidas', () => {
    expect(sanitizeRentalData({ unit: ' 707 ', rooms: 2, bathrooms: '2', expenses: 200000, hack: 'x' }))
      .toEqual({ unit: '707', rooms: 2, bathrooms: 2, expenses: 200000 })
  })
  it('descarta textos vacíos, números inválidos y negativos', () => {
    expect(sanitizeRentalData({ unit: '  ', rooms: 'dos', expenses: -5, pets: null })).toBeNull()
  })
  it('acepta el JSON como string (como viene de la base)', () => {
    expect(sanitizeRentalData('{"term_months":24,"fee_pct":4.15}')).toEqual({ term_months: 24, fee_pct: 4.15 })
    expect(sanitizeRentalData('{roto')).toBeNull()
  })
  it('limita "por qué este valor" a 3 puntos completos', () => {
    const r = sanitizeRentalData({ why_points: [
      { title: 'A', body: 'a' }, { title: 'B' }, { title: 'C', body: 'c' }, { title: 'D', body: 'd' }, { title: 'E', body: 'e' },
    ] })
    expect(r?.why_points).toEqual([{ title: 'A', body: 'a' }, { title: 'C', body: 'c' }, { title: 'D', body: 'd' }])
  })
  it('acepta pesos de superficie sólo si están los tres y son fracciones', () => {
    expect(sanitizeRentalData({ surface_weights: { covered: 1, semi: 0.33, uncovered: 0.25 } })?.surface_weights)
      .toEqual({ covered: 1, semi: 0.33, uncovered: 0.25 })
    expect(sanitizeRentalData({ surface_weights: { covered: 1, semi: 33, uncovered: 25 } })).toBeNull()
    expect(sanitizeRentalData({ surface_weights: { covered: 1 } })).toBeNull()
  })
})

describe('Appraisal — operación y moneda', () => {
  it('por defecto es venta en dólares (comportamiento histórico)', () => {
    const a = Appraisal.create(base as any)
    expect(a.operation_type).toBe('venta')
    expect(a.currency).toBe('USD')
    expect(a.rental).toBeNull()
  })
  it('alquiler arranca en pesos', () => {
    expect(defaultCurrencyFor('alquiler')).toBe('ARS')
    expect(Appraisal.create({ ...base, operation_type: 'alquiler' } as any).currency).toBe('ARS')
  })
  it('una venta nunca guarda datos de alquiler', () => {
    expect(Appraisal.create({ ...base, operation_type: 'venta', rental: { rooms: 2 } } as any).rental).toBeNull()
  })
  it('rechaza operación o moneda inválidas', () => {
    expect(() => Appraisal.create({ ...base, operation_type: 'permuta' } as any)).toThrow()
    expect(() => Appraisal.create({ ...base, currency: 'EUR' } as any)).toThrow()
  })
})
