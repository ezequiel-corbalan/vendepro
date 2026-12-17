// Cuentas de una tasación de VENTA en la pantalla de carga. La mediana y el
// redondeo son los mismos que usa el backend al proponer precios
// (`suggest-appraisal-pricing.ts`): si cambian allá, cambian acá.
import { calcWeightedArea, DEFAULT_SURFACE_WEIGHTS, type SurfaceWeights } from './surface-weights'

export interface SaleComparableInput {
  kind?: 'publicacion' | 'venta'
  price?: number | null
  closing_price_usd?: number | null
  covered_area?: number | null
  total_area?: number | null
  usd_per_m2?: number | null
}

const pos = (n: number | null | undefined): number | null => (typeof n === 'number' && n > 0 ? n : null)

/**
 * Superficie con la que se compara: ponderada si se conocen los m² cubiertos;
 * si no, la total. Sin los cubiertos, ponderar contaría todo como descubierto.
 */
export function comparableArea(
  a: { covered_area?: number | null; semi_area?: number | null; total_area?: number | null },
  weights: SurfaceWeights = DEFAULT_SURFACE_WEIGHTS,
): number | null {
  return pos(a.covered_area) ? calcWeightedArea(a.covered_area, a.semi_area, a.total_area, weights) : pos(a.total_area)
}

/** USD/m² de un comparable. En una venta manda el precio de cierre. */
export function comparableUsdPerM2(c: SaleComparableInput, weights?: SurfaceWeights): number | null {
  const price = c.kind === 'venta' ? pos(c.closing_price_usd) ?? pos(c.price) : pos(c.price)
  const area = comparableArea(c, weights)
  return price && area ? Math.round(price / area) : null
}

/**
 * Aplica un cambio y mantiene el USD/m² al día, salvo que el asesor haya
 * escrito el suyo: un valor que no coincide con la cuenta anterior no se toca.
 */
export function patchWithUsdPerM2<T extends SaleComparableInput>(prev: T, patch: Partial<T>, weights?: SurfaceWeights): Partial<T> {
  if ('usd_per_m2' in patch) return patch
  const own = pos(prev.usd_per_m2)
  if (own && own !== comparableUsdPerM2(prev, weights)) return patch
  return { ...patch, usd_per_m2: comparableUsdPerM2({ ...prev, ...patch }, weights) }
}

/** Redondeo comercial: a los USD 1.000 más cercanos (5.000 arriba de 200k). */
export function roundSalePrice(v: number): number {
  const step = v >= 200_000 ? 5_000 : 1_000
  return Math.round(v / step) * step
}

export interface SaleMarketSummary {
  count: number
  median: number | null
  min: number | null
  max: number | null
  /** Mediana × superficie de la propiedad, redondeado. */
  baseValue: number | null
}

export function summarizeSaleMarket(comparables: SaleComparableInput[], area: number | null, weights?: SurfaceWeights): SaleMarketSummary {
  const v = comparables
    .map((c) => pos(c.usd_per_m2) ?? comparableUsdPerM2(c, weights))
    .filter((n): n is number => n !== null)
    .sort((a, b) => a - b)
  if (v.length === 0) return { count: 0, median: null, min: null, max: null, baseValue: null }
  const mid = Math.floor(v.length / 2)
  const median = v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
  return {
    count: v.length, median: Math.round(median), min: v[0], max: v[v.length - 1],
    baseValue: pos(area) ? roundSalePrice(median * area!) : null,
  }
}
