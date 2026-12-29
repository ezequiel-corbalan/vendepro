import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import fixture from './rental-example.json'
import {
  calcWeightedArea, pricePerM2, summarizeRentalMarket, compareToMarket,
  feeAmount, vacancyCost, reviewDate,
  formatMoney, formatNumber, formatArea, formatPct,
  recommendedVsMarketText, testVsMarketText,
  DEFAULT_SURFACE_WEIGHTS,
} from '../rental-appraisal-math'

const e = fixture.entrada
const r = fixture.resultados_esperados
const comparables = e.comparables as Array<{ price: number; covered_area: number; currency: 'ARS' | 'USD' }>

function summary(over: Partial<Parameters<typeof summarizeRentalMarket>[0]> = {}) {
  return summarizeRentalMarket({
    recommendedPrice: e.suggested_price,
    testPrice: e.test_price,
    coveredArea: e.covered_area,
    currency: 'ARS',
    comparables,
    ...over,
  })
}

describe('caso de referencia (resultados_esperados)', () => {
  it('valor por m² de cada comparable: precio ÷ m² cubiertos, entero', () => {
    expect(summary().perM2).toEqual(r.comparables_per_m2)
  })
  it('promedio por m²: promedio de los valores ya redondeados', () => {
    expect(summary().avgPerM2).toBe(r.avg_per_m2)
  })
  it('valor por m² de la propiedad: recomendado ÷ m² cubiertos', () => {
    expect(summary().propertyPerM2).toBe(r.property_per_m2)
  })
  it('diferencia con el mercado: recomendado ÷ precio promedio − 1, 1 decimal', () => {
    const s = summary()
    expect(s.recommended).toEqual({ diffPct: r.recommended_diff_pct, tone: r.recommended_tone })
    expect(recommendedVsMarketText(s.recommended)).toBe(r.recommended_text)
  })
  it('el valor de prueba queda en línea con la zona', () => {
    const s = summary()
    expect(s.test?.tone).toBe(r.test_tone)
    expect(testVsMarketText(s.test)).toBe(r.test_text)
  })
  it('rango de precios publicados', () => {
    const s = summary()
    expect([s.minPrice, s.maxPrice]).toEqual([r.min_price, r.max_price])
  })
  it('superficie ponderada con los pesos pasados a mano (33% / 25%)', () => {
    const w = calcWeightedArea(e.covered_area, e.semi_area, e.total_area, e.surface_weights)
    expect(w).toBe(r.weighted_area)
    expect(formatArea(w)).toBe(r.weighted_area_text)
  })
  it('honorarios: recomendado × meses × %', () => {
    const fee = feeAmount(e.suggested_price, e.term_months, e.fee_pct)
    expect(fee).toBe(r.fee_amount)
    expect(formatMoney(fee, 'ARS')).toBe(r.fee_amount_text)
  })
  it('mes vacío sin expensas: "Más de $ 950.000", nunca un total', () => {
    const v = vacancyCost({ rent: e.suggested_price })
    expect(v?.complete).toBe(r.vacancy_without_expenses_complete)
    expect(formatMoney(v?.known, 'ARS')).toBe(r.vacancy_without_expenses_text)
  })
})

describe('summarizeRentalMarket — reglas', () => {
  it('con menos de 3 comparables muestra los avisos pero no promedio ni diferencia', () => {
    const s = summary({ comparables: comparables.slice(0, 2) })
    expect(s.perM2).toEqual(r.comparables_per_m2.slice(0, 2))
    expect(s.hasAverage).toBe(false)
    expect(s.avgPerM2).toBeNull()
    expect(s.avgPrice).toBeNull()
    expect(s.recommended).toBeNull()
    expect(s.test).toBeNull()
    expect(s.minPrice).toBe(999000)
  })
  it('un comparable en otra moneda no entra en el promedio', () => {
    const s = summary({ comparables: [...comparables, { price: 800, covered_area: 40, currency: 'USD' }] })
    expect(s.perM2).toEqual([...r.comparables_per_m2, null])
    expect(s.avgPerM2).toBe(r.avg_per_m2)
    expect(s.countedCount).toBe(3)
    expect(s.recommended?.diffPct).toBe(r.recommended_diff_pct)
  })
  it('si la moneda ajena deja menos de 3, no hay promedio', () => {
    const mixed = [comparables[0]!, comparables[1]!, { price: 800, covered_area: 40, currency: 'USD' as const }]
    expect(summary({ comparables: mixed }).hasAverage).toBe(false)
  })
  it('un aviso sin m² cubiertos cuenta para el precio promedio pero no para el $/m²', () => {
    const s = summary({ comparables: [...comparables, { price: 1000000, covered_area: null as any, currency: 'ARS' }] })
    expect(s.perM2[3]).toBeNull()
    expect(s.avgPerM2).toBe(r.avg_per_m2)
    expect(s.countedCount).toBe(4)
  })
  it('sin recomendado no hay $/m² de la propiedad ni comparación', () => {
    const s = summary({ recommendedPrice: null })
    expect(s.propertyPerM2).toBeNull()
    expect(s.recommended).toBeNull()
  })
})

describe('compareToMarket — el texto cambia según el signo', () => {
  it('menos de 3% de diferencia: en línea', () => {
    expect(compareToMarket(1029, 1000)?.tone).toBe('in_line')
    expect(compareToMarket(971, 1000)?.tone).toBe('in_line')
    expect(recommendedVsMarketText(compareToMarket(1010, 1000))).toBe('El recomendado está en línea con el promedio publicado.')
  })
  it('3% o más por encima', () => {
    const c = compareToMarket(1030, 1000)
    expect(c).toEqual({ diffPct: 3, tone: 'above' })
    expect(recommendedVsMarketText(c)).toBe('El recomendado está 3,0% por encima del promedio publicado.')
    expect(testVsMarketText(c)).toBe('Está 3,0% por encima de lo que hoy se publica en la zona.')
  })
  it('sin datos no hay frase', () => {
    expect(compareToMarket(null, 1000)).toBeNull()
    expect(compareToMarket(1000, 0)).toBeNull()
    expect(recommendedVsMarketText(null)).toBeNull()
    expect(testVsMarketText(null)).toBeNull()
  })
})

describe('vacancyCost', () => {
  it('con alquiler, expensas y servicios da un total', () => {
    expect(vacancyCost({ rent: 950000, expenses: 200000, services: 50000 })).toEqual({ known: 1200000, complete: true })
  })
  it('suma impuestos si están', () => {
    expect(vacancyCost({ rent: 950000, expenses: 200000, services: 50000, taxes: 30000 })?.known).toBe(1230000)
  })
  it('si falta servicios, es "más de" con lo conocido', () => {
    expect(vacancyCost({ rent: 950000, expenses: 200000 })).toEqual({ known: 1150000, complete: false })
  })
  it('sin alquiler no hay nada que mostrar', () => {
    expect(vacancyCost({ expenses: 200000 })).toBeNull()
  })
})

describe('reviewDate', () => {
  it('fecha de publicación + 30 días', () => {
    expect(reviewDate('2026-12-15')).toBe('2027-01-14')
  })
  it('respeta otro día de revisión', () => {
    expect(reviewDate('2026-12-15', 45)).toBe('2027-01-29')
  })
  it('sin fecha: null (el informe dice "A definir")', () => {
    expect(reviewDate(null)).toBeNull()
    expect(reviewDate('')).toBeNull()
    expect(reviewDate('mañana')).toBeNull()
  })
})

describe('otras cuentas', () => {
  it('pricePerM2 sin datos devuelve null, nunca 0', () => {
    expect(pricePerM2(null, 40)).toBeNull()
    expect(pricePerM2(999000, 0)).toBeNull()
    expect(pricePerM2(0, 40)).toBeNull()
  })
  it('feeAmount sin algún dato devuelve null', () => {
    expect(feeAmount(950000, null, 4.15)).toBeNull()
    expect(feeAmount(950000, 24, 0)).toBeNull()
  })
  it('calcWeightedArea con los pesos por defecto del repo (75% / 25%)', () => {
    expect(calcWeightedArea(43.5, 6, 49.5)).toBe(48)
    expect(DEFAULT_SURFACE_WEIGHTS).toEqual({ covered: 1, semi: 0.75, uncovered: 0.25 })
    expect(calcWeightedArea(null, null, null)).toBeNull()
  })
})

describe('formato', () => {
  it('moneda', () => {
    expect(formatMoney(950000, 'ARS')).toBe(r.recommended_text_money)
    expect(formatMoney(120000, 'USD')).toBe('USD 120.000')
    expect(formatMoney(1234567.6, 'ARS')).toBe('$ 1.234.568')
  })
  it('nunca "$ 0" ni un monto vacío', () => {
    expect(formatMoney(0, 'ARS')).toBeNull()
    expect(formatMoney(null, 'ARS')).toBeNull()
    expect(formatMoney(undefined, 'USD')).toBeNull()
  })
  it('números y porcentajes', () => {
    expect(formatNumber(21839)).toBe('21.839')
    expect(formatNumber(999)).toBe('999')
    expect(formatPct(-9.5)).toBe('9,5%')
    expect(formatPct(4.15, 2)).toBe('4,15%')
    expect(formatPct(85, 0)).toBe('85%')
  })
  it('superficies sin decimales de relleno', () => {
    expect(formatArea(49.5)).toBe('49,5')
    expect(formatArea(40)).toBe('40')
    expect(formatArea(null)).toBeNull()
  })
})

// ── Anti-drift: el fixture y el módulo tienen que ser los del backend ──
describe('espejo con el backend', () => {
  const core = resolve(process.cwd(), '../vendepro-backend/packages/core')
  const backendFixture = resolve(core, 'tests/fixtures/rental-example.json')
  const backendModule = resolve(core, 'src/domain/rules/rental-appraisal-math.ts')
  const run = existsSync(backendFixture) ? it : it.skip

  run('el fixture es idéntico al del backend', () => {
    expect(fixture).toEqual(JSON.parse(readFileSync(backendFixture, 'utf8')))
  })
  run('el código es idéntico al del backend (salvo cabecera e import)', () => {
    const body = (src: string) => src.slice(src.indexOf('export type MoneyCurrency')).split('\r\n').join('\n')
    const local = readFileSync(resolve(process.cwd(), 'src/lib/rental-appraisal-math.ts'), 'utf8')
    expect(body(local)).toBe(body(readFileSync(backendModule, 'utf8')))
  })
})
