import { describe, it, expect, vi } from 'vitest'
import { approximateAddress, rankCrmComparables, type CrmComparableCandidate } from '../../../src/domain/rules/crm-comparables'
import { GetCrmComparableUseCase, SuggestCrmComparablesUseCase } from '../../../src/application/use-cases/appraisals/suggest-crm-comparables'

const now = new Date('2026-12-17T12:00:00Z')
const cand = (o: Partial<CrmComparableCandidate>): CrmComparableCandidate => ({
  id: 'x', source: 'cierre', address: null, neighborhood: 'Villa Ejemplo', property_type: 'departamento',
  covered_area: 60, total_area: 70, semi_area: null, rooms: 3, bathrooms: null, parking: null, age: null,
  currency: 'USD', price: 150_000, closing_price_usd: 140_000, closed_at: '2026-10-01', image_url: null, ...o,
})
const target = { neighborhood: 'villa ejemplo', property_type: 'departamento', covered_area: 60, rooms: 3 }

describe('approximateAddress', () => {
  it.each([
    ['Calle Falsa 2531 4° B', 'Calle Falsa al 2500'],
    ['Calle Falsa 2531', 'Calle Falsa al 2500'],
    ['11 de Ejemplo 1888, piso 3', '11 de Ejemplo al 1800'],
    ['Calle Falsa al 2400', 'Calle Falsa al 2400'],
    ['Av. 3 de Ejemplo 45', 'Av. 3 de Ejemplo al 0'],
    ['Esquina Ejemplo, CABA', 'Esquina Ejemplo'],
  ])('%s → %s', (input, out) => expect(approximateAddress(input)).toBe(out))
  it('sin dirección devuelve null', () => expect(approximateAddress('  ')).toBeNull())
})

describe('rankCrmComparables', () => {
  it('pone primero el mismo barrio y la superficie más parecida', () => {
    const r = rankCrmComparables([
      cand({ id: 'otro-barrio', address: 'A 100', neighborhood: 'Otro' }),
      cand({ id: 'mas-grande', address: 'B 100', covered_area: 80 }),
      cand({ id: 'igual', address: 'C 100' }),
    ], target, { now })
    expect(r.map((c) => c.id)).toEqual(['igual', 'mas-grande', 'otro-barrio'])
    expect(r[0]!.same_neighborhood).toBe(true)
  })

  it('deja afuera otro tipo, superficies muy distintas, sin precio y la propia propiedad', () => {
    const r = rankCrmComparables([
      cand({ id: 'casa', property_type: 'casa' }),
      cand({ id: 'enorme', covered_area: 200 }),
      cand({ id: 'sin-precio', price: null, closing_price_usd: null }),
      cand({ id: 'yo', source: 'propiedad' }),
    ], { ...target, exclude_property_id: 'yo' }, { now })
    expect(r).toEqual([])
  })

  it('la misma venta en las dos bases aparece una vez, con su precio de cierre', () => {
    const r = rankCrmComparables([
      cand({ id: 'p', source: 'propiedad', address: 'Calle Uno 1200', closing_price_usd: null }),
      cand({ id: 's', address: 'calle uno 1200' }),
    ], target, { now })
    expect(r.map((c) => c.id)).toEqual(['s'])
  })

  it('una venta más reciente gana a una vieja igual', () => {
    const r = rankCrmComparables([
      cand({ id: 'vieja', address: 'A 100', closed_at: '2023-01-01' }),
      cand({ id: 'nueva', address: 'B 100', closed_at: '2026-11-01' }),
    ], target, { now })
    expect(r[0]!.id).toBe('nueva')
  })
})

describe('casos de uso', () => {
  it('sugiere sobre los candidatos de la organización y la operación', async () => {
    const repo = { findCandidates: vi.fn().mockResolvedValue([cand({ address: 'Calle Uno 1234' })]), findProperty: vi.fn() }
    const r = await new SuggestCrmComparablesUseCase(repo).execute({ orgId: 'o1', operation: 'venta', ...target })
    expect(repo.findCandidates).toHaveBeenCalledWith('o1', 'venta')
    expect(r[0]!.public_address).toBe('Calle Uno al 1200')
  })
  it('propiedad inexistente → null', async () => {
    const repo = { findCandidates: vi.fn(), findProperty: vi.fn().mockResolvedValue(null) }
    expect(await new GetCrmComparableUseCase(repo).execute('o1', 'nada')).toBeNull()
  })
})
