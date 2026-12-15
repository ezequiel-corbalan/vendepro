/**
 * Matemática de una tasación de ALQUILER. Módulo puro: sin I/O, sin fechas
 * implícitas, sin IA. Todo número que aparece en el informe sale de acá.
 *
 * ⚠ ESPEJO: esta es la copia del frontend. El original vive en
 *   vendepro-backend/packages/core/src/domain/rules/rental-appraisal-math.ts
 * Las dos corren contra el mismo fixture (`rental-example.json`). Si cambiás
 * una regla acá, cambiala allá y actualizá el fixture en los dos lados.
 *
 * Regla general: si falta un dato, la función devuelve `null` y el informe
 * no muestra esa fila. Nunca se inventa ni se completa con cero.
 */

import { DEFAULT_SURFACE_WEIGHTS, type SurfaceWeights } from './surface-weights'

export type MoneyCurrency = 'USD' | 'ARS'

export type SurfaceWeightsInput = SurfaceWeights

/** Estándar AR del repo: 100% / 75% / 25% (el mismo de la organización). */
export { DEFAULT_SURFACE_WEIGHTS }

/** Mínimo de avisos comparables para publicar un promedio. */
export const MIN_COMPARABLES_FOR_AVERAGE = 3
/** Por debajo de este % (absoluto) decimos "en línea con la zona". */
export const IN_LINE_THRESHOLD_PCT = 3

function pos(v: unknown): number | null {
  const n = typeof v === 'number' ? v : v === null || v === undefined || v === '' ? NaN : Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}
function round1(n: number): number {
  return Math.round(n * 10) / 10
}

// ── Superficie ────────────────────────────────────────────────

/**
 * ponderada = cubierta·Wc + semi·Ws + descubierta·Wd,
 * con descubierta = max(0, total − cubierta − semi).
 * Mismo cálculo que `calcWeightedArea` del frontend (`lib/surface-weights.ts`).
 */
export function calcWeightedArea(
  covered: number | null | undefined,
  semi: number | null | undefined,
  total: number | null | undefined,
  weights: SurfaceWeightsInput = DEFAULT_SURFACE_WEIGHTS,
): number | null {
  const c = Number(covered) || 0
  const s = Number(semi) || 0
  const t = Number(total) || 0
  if (c <= 0 && t <= 0) return null
  const uncovered = Math.max(0, t - c - s)
  return Math.round((c * weights.covered + s * weights.semi + uncovered * weights.uncovered) * 100) / 100
}

// ── Valor por m² ──────────────────────────────────────────────

/** precio ÷ m² CUBIERTOS, sin expensas, redondeado a entero. */
export function pricePerM2(price: number | null | undefined, coveredArea: number | null | undefined): number | null {
  const p = pos(price)
  const a = pos(coveredArea)
  if (p === null || a === null) return null
  return Math.round(p / a)
}

export interface RentalComparableInput {
  price?: number | null
  covered_area?: number | null
  currency?: MoneyCurrency | null
}

export type MarketTone = 'below' | 'above' | 'in_line'

export interface MarketComparison {
  /** Diferencia en %, con 1 decimal y signo (−9.5 = 9,5% por debajo). */
  diffPct: number
  tone: MarketTone
}

export interface RentalMarketSummary {
  /** $/m² de cada aviso, en el mismo orden de entrada. null = no calculable o en otra moneda. */
  perM2: Array<number | null>
  /** Avisos que entran en las cuentas (misma moneda, con precio). */
  countedCount: number
  /** true si hay suficientes avisos para publicar promedio y diferencia. */
  hasAverage: boolean
  /** Promedio de los $/m² YA redondeados. null con menos de 3 avisos. */
  avgPerM2: number | null
  /** Precio promedio de los avisos. null con menos de 3 avisos. */
  avgPrice: number | null
  /** Rango de precios publicados (se muestra aunque no haya promedio). */
  minPrice: number | null
  maxPrice: number | null
  /** recomendado ÷ m² cubiertos. */
  propertyPerM2: number | null
  /** Recomendado contra el precio promedio de los avisos. */
  recommended: MarketComparison | null
  /** Valor de prueba contra el precio promedio de los avisos. */
  test: MarketComparison | null
}

export function compareToMarket(price: number | null | undefined, avgPrice: number | null | undefined): MarketComparison | null {
  const p = pos(price)
  const avg = pos(avgPrice)
  if (p === null || avg === null) return null
  const diffPct = round1((p / avg - 1) * 100)
  const tone: MarketTone = Math.abs(diffPct) < IN_LINE_THRESHOLD_PCT ? 'in_line' : diffPct < 0 ? 'below' : 'above'
  return { diffPct, tone }
}

export function summarizeRentalMarket(input: {
  recommendedPrice?: number | null
  testPrice?: number | null
  coveredArea?: number | null
  currency: MoneyCurrency
  comparables: RentalComparableInput[]
}): RentalMarketSummary {
  // Un aviso en otra moneda se muestra, pero no entra en ninguna cuenta.
  const sameCurrency = (c: RentalComparableInput) => (c.currency ?? input.currency) === input.currency
  const perM2 = input.comparables.map((c) => (sameCurrency(c) ? pricePerM2(c.price, c.covered_area) : null))

  const prices = input.comparables.filter(sameCurrency).map((c) => pos(c.price)).filter((p): p is number => p !== null)
  const perM2Valid = perM2.filter((v): v is number => v !== null)

  const hasAverage = prices.length >= MIN_COMPARABLES_FOR_AVERAGE
  const avgPrice = hasAverage ? prices.reduce((a, b) => a + b, 0) / prices.length : null
  const avgPerM2 = perM2Valid.length >= MIN_COMPARABLES_FOR_AVERAGE
    ? Math.round(perM2Valid.reduce((a, b) => a + b, 0) / perM2Valid.length)
    : null

  return {
    perM2,
    countedCount: prices.length,
    hasAverage,
    avgPerM2,
    avgPrice,
    minPrice: prices.length ? Math.min(...prices) : null,
    maxPrice: prices.length ? Math.max(...prices) : null,
    propertyPerM2: pricePerM2(input.recommendedPrice, input.coveredArea),
    recommended: compareToMarket(input.recommendedPrice, avgPrice),
    test: compareToMarket(input.testPrice, avgPrice),
  }
}

// ── Honorarios ────────────────────────────────────────────────

/** recomendado × meses × %. Sin ajustes: el informe lo aclara. */
export function feeAmount(
  monthlyRent: number | null | undefined,
  months: number | null | undefined,
  feePct: number | null | undefined,
): number | null {
  const r = pos(monthlyRent)
  const m = pos(months)
  const f = pos(feePct)
  if (r === null || m === null || f === null) return null
  return Math.round(r * m * f / 100)
}

// ── Costo de un mes vacío ─────────────────────────────────────

export interface VacancyCost {
  /** Suma de lo que SÍ se conoce. */
  known: number
  /** true sólo si están alquiler, expensas y servicios. */
  complete: boolean
}

/**
 * alquiler + expensas + servicios (+ impuestos si están).
 * Si falta expensas o servicios, `complete` es false y el informe dice
 * "Más de $ X": nunca presenta un total parcial como si fuera el total.
 */
export function vacancyCost(input: {
  rent?: number | null
  expenses?: number | null
  services?: number | null
  taxes?: number | null
}): VacancyCost | null {
  const rent = pos(input.rent)
  if (rent === null) return null
  const expenses = pos(input.expenses)
  const services = pos(input.services)
  const taxes = pos(input.taxes)
  return {
    known: rent + (expenses ?? 0) + (services ?? 0) + (taxes ?? 0),
    complete: expenses !== null && services !== null,
  }
}

// ── Fechas ────────────────────────────────────────────────────

/** fecha de publicación + N días (default 30), como YYYY-MM-DD. Sin fecha: null ("A definir"). */
export function reviewDate(publicationDate: string | null | undefined, reviewDay = 30): string | null {
  if (!publicationDate) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(publicationDate)
  if (!m) return null
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  if (Number.isNaN(d.getTime())) return null
  d.setUTCDate(d.getUTCDate() + reviewDay)
  return d.toISOString().slice(0, 10)
}

// ── Formato (es-AR, sin depender de Intl) ─────────────────────

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** 21839 → "21.839" · 45.48 (1 decimal) → "45,5" */
export function formatNumber(n: number | null | undefined, decimals = 0): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  const fixed = Math.abs(n).toFixed(decimals)
  const [int, dec] = fixed.split('.')
  const body = groupThousands(int!) + (dec ? ',' + dec : '')
  return (n < 0 && Number(fixed) !== 0 ? '-' : '') + body
}

/** Como formatNumber pero sin ceros decimales de relleno: 49.5 → "49,5", 40 → "40". */
export function formatArea(n: number | null | undefined): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  const r = round1(n)
  return formatNumber(r, Number.isInteger(r) ? 0 : 1)
}

/** 950000 ARS → "$ 950.000" · 120000 USD → "USD 120.000". Cero o vacío → null (no se muestra). */
export function formatMoney(amount: number | null | undefined, currency: MoneyCurrency): string | null {
  const a = pos(amount)
  if (a === null) return null
  return `${currency === 'ARS' ? '$' : 'USD'} ${formatNumber(Math.round(a))}`
}

/** −9.5 → "9,5%" (el signo lo expresa el texto: "por debajo" / "por encima"). */
export function formatPct(n: number | null | undefined, decimals = 1): string | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null
  return `${formatNumber(Math.abs(n), decimals)}%`
}

// ── Frases de comparación ─────────────────────────────────────

/** Frase del recuadro bajo "Por qué este valor". */
export function recommendedVsMarketText(c: MarketComparison | null): string | null {
  if (!c) return null
  if (c.tone === 'in_line') return 'El recomendado está en línea con el promedio publicado.'
  return `El recomendado está ${formatPct(c.diffPct)} por ${c.tone === 'below' ? 'debajo' : 'encima'} del promedio publicado.`
}

/** Frase junto al valor de prueba. */
export function testVsMarketText(c: MarketComparison | null): string | null {
  if (!c) return null
  if (c.tone === 'in_line') return 'Está en línea con lo que hoy se publica en la zona.'
  return `Está ${formatPct(c.diffPct)} por ${c.tone === 'below' ? 'debajo' : 'encima'} de lo que hoy se publica en la zona.`
}
