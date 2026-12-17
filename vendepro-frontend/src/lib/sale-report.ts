// Cuentas del informe de VENTA con diseño de impresión. Las hace el código, no
// la IA, y si falta un dato devuelven null: esa parte del informe no se dibuja.
import type { AppraisalComparable, AppraisalContext, TemplateBlock } from '@/components/tasaciones/renderer/types'
import { formatMoney, formatPct } from './rental-appraisal-math'
import { comparableArea, comparableUsdPerM2 } from './sale-appraisal-math'

/** 'report' = páginas A4 a hoja completa; 'sheet' = el informe entero en una hoja. */
export type SaleLayout = 'report' | 'sheet'

export function blockLayout(data: unknown): SaleLayout | null {
  const l = (data as { layout?: unknown } | null | undefined)?.layout
  return l === 'report' || l === 'sheet' ? l : null
}

/** ¿La plantilla usa el diseño nuevo? Las tasaciones anteriores no lo tienen y no cambian. */
export function usesSaleReport(blocks: Array<Pick<TemplateBlock, 'data'>> | null | undefined): boolean {
  return (blocks ?? []).some((b) => blockLayout(b.data) !== null)
}

const pos = (n: unknown): number | null => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null)

function median(values: number[]): number | null {
  if (values.length === 0) return null
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2
}

const isUsd = (c: AppraisalComparable) => (c.currency ?? 'USD') === 'USD'

/** Precio que manda en cada comparable: en una venta, sólo el cierre informado. */
export function headlinePrice(c: AppraisalComparable): { amount: number | null; closed: boolean } {
  const close = c.kind === 'venta' ? pos(c.closing_price_usd) : null
  return close ? { amount: close, closed: true } : { amount: pos(c.price), closed: false }
}

export function comparablePerM2(c: AppraisalComparable): number | null {
  if (!isUsd(c)) return null
  return pos(c.usd_per_m2) ?? comparableUsdPerM2(c)
}

/** Diferencia entre lo publicado y el cierre. Positivo: cerró por debajo. */
export function closingGapPct(c: AppraisalComparable): number | null {
  const close = c.kind === 'venta' ? pos(c.closing_price_usd) : null
  const asked = pos(c.price)
  return close && asked && isUsd(c) ? ((asked - close) / asked) * 100 : null
}

export interface SaleMarket {
  published: AppraisalComparable[]
  sold: AppraisalComparable[]
  publishedPerM2: number[]
  /** Sólo ventas con precio de cierre informado. */
  soldPerM2: number[]
  publishedMedian: number | null
  soldMedian: number | null
  /** Promedio de la diferencia publicado → cierre (mínimo 2 casos). */
  avgGapPct: number | null
  gapCount: number
  area: number | null
  ownPerM2: number | null
}

const MIN_FOR_SUMMARY = 2

export function saleMarket(a: AppraisalContext): SaleMarket {
  const list = a.comparables ?? []
  const published = list.filter((c) => (c.kind ?? 'publicacion') === 'publicacion')
  const sold = list.filter((c) => c.kind === 'venta')
  const perM2 = (cs: AppraisalComparable[]) => cs.map(comparablePerM2).filter((n): n is number => n !== null)
  const publishedPerM2 = perM2(published)
  const soldPerM2 = perM2(sold.filter((c) => headlinePrice(c).closed))
  const gaps = sold.map(closingGapPct).filter((n): n is number => n !== null)
  const area = pos(a.weighted_area) ?? comparableArea(a)
  return {
    published, sold, publishedPerM2, soldPerM2,
    publishedMedian: publishedPerM2.length >= MIN_FOR_SUMMARY ? median(publishedPerM2) : null,
    soldMedian: soldPerM2.length >= MIN_FOR_SUMMARY ? median(soldPerM2) : null,
    avgGapPct: gaps.length >= MIN_FOR_SUMMARY ? gaps.reduce((s, g) => s + g, 0) / gaps.length : null,
    gapCount: gaps.length,
    area, ownPerM2: salePerM2(a.prices?.suggested, area),
  }
}

export function salePerM2(price: number | null | undefined, area: number | null): number | null {
  const p = pos(price)
  return p && area ? Math.round(p / area) : null
}

/** "6,2% por debajo de" / "en línea con" (menos de 3% de diferencia). */
function relation(value: number, reference: number): string {
  const diff = ((value - reference) / reference) * 100
  if (Math.abs(diff) < 3) return 'en línea con'
  return `${formatPct(diff)} por ${diff < 0 ? 'debajo' : 'encima'} de`
}

/** Dónde queda el valor sugerido frente a lo publicado y a lo vendido. */
export function positionText(m: SaleMarket): string | null {
  if (!m.ownPerM2) return null
  const pub = m.publishedMedian ? relation(m.ownPerM2, m.publishedMedian) : null
  const sold = m.soldMedian ? relation(m.ownPerM2, m.soldMedian) : null
  if (!pub && !sold) return null
  const parts = pub && pub === sold
    ? [`${pub} lo que se publica`, 'lo que se vendió']
    : [pub && `${pub} lo que se publica`, sold && `${sold} lo que se vendió`].filter(Boolean)
  return `Con el valor sugerido, el m² de tu propiedad queda ${parts.join(' y ')}.`
}

export function gapText(m: SaleMarket): string | null {
  if (m.avgGapPct === null) return null
  if (Math.abs(m.avgGapPct) < 0.5) return 'Cerraron, en promedio, al precio publicado.'
  return `Cerraron, en promedio, ${formatPct(m.avgGapPct)} por ${m.avgGapPct > 0 ? 'debajo' : 'encima'} del precio publicado.`
}

const rangeText = (values: Array<number | null>): string | null => {
  const v = values.filter((n): n is number => n !== null)
  if (v.length < MIN_FOR_SUMMARY) return null
  const min = formatMoney(Math.min(...v), 'USD'), max = formatMoney(Math.max(...v), 'USD')
  return min === max ? `a ${min}` : `entre ${min} y ${max}`
}

/** "Por qué este valor": frases fijas con números calculados. */
export function saleWhyPoints(a: AppraisalContext, m: SaleMarket): Array<{ title: string; body: string }> {
  const out: Array<{ title: string; body: string }> = []
  const asked = rangeText(m.published.filter(isUsd).map((c) => pos(c.price)))
  if (asked) out.push({ title: 'Lo que hoy compite', body: `${m.published.filter((c) => isUsd(c) && pos(c.price)).length} propiedades similares se publican ${asked}.` })
  const closed = m.sold.filter((c) => headlinePrice(c).closed)
  const closedRange = rangeText(closed.map((c) => pos(c.closing_price_usd)))
  if (closedRange) out.push({ title: 'Lo que realmente se pagó', body: `${closed.length} propiedades similares se vendieron ${closedRange}.` })
  const position = positionText(m)
  if (position) out.push({ title: 'Dónde queda tu propiedad', body: position })
  return out
}

/** Parte un listado para que cada hoja entre completa y ninguna quede con una sola fila. */
export function paginate<T>(items: T[], perPage: number): T[][] {
  const pages: T[][] = []
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage))
  const last = pages[pages.length - 1]
  if (pages.length > 1 && last.length === 1) last.unshift(pages[pages.length - 2].pop()!)
  return pages
}
