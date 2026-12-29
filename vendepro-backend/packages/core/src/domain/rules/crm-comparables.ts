import type { AppraisalCurrency } from '../value-objects/appraisal-rental-data'

// ── Comparables que ya están en el CRM ───────────────────────────
//
// Una inmobiliaria tiene sus cierres en dos lugares: la base de "Cierres
// reales" (`sold_properties`) y las propiedades que ella misma vendió
// (`properties`). Acá se unifican y se ordenan por parecido con la propiedad
// que se está tasando, para que el asesor sólo tilde.

export type CrmComparableOperation = 'venta' | 'alquiler'

export interface CrmComparableCandidate {
  id: string
  /** 'cierre' = base de Cierres reales · 'propiedad' = propiedad del CRM. */
  source: 'cierre' | 'propiedad'
  /** Dirección completa, para que el asesor la reconozca. No se publica. */
  address: string | null
  neighborhood: string | null
  property_type: string | null
  covered_area: number | null
  total_area: number | null
  semi_area: number | null
  rooms: number | null
  bathrooms: number | null
  parking: number | null
  age: number | null
  currency: AppraisalCurrency
  /** Último precio publicado. */
  price: number | null
  /** Precio real de cierre. `null` si nadie lo cargó: nunca se supone. */
  closing_price_usd: number | null
  closed_at: string | null
  image_url: string | null
}

export interface CrmComparableTarget {
  neighborhood?: string | null
  property_type?: string | null
  covered_area?: number | null
  total_area?: number | null
  rooms?: number | null
  exclude_property_id?: string | null
}

export interface RankedCrmComparable extends CrmComparableCandidate {
  /** Dirección que va al informe: sin altura exacta ni unidad. */
  public_address: string | null
  same_neighborhood: boolean
  score: number
}

const MAX_AREA_GAP = 0.5
const DEFAULT_LIMIT = 8
const YEAR_MS = 365 * 24 * 60 * 60 * 1000

const normalize = (s: string | null | undefined) =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/** Mismo tipo con distinto nombre según la pantalla donde se cargó. */
const typeKey = (t: string | null | undefined) => {
  const k = normalize(t)
  return k === 'lote' ? 'terreno' : k
}

/**
 * "Campana 2531 4° B" → "Campana al 2500".
 *
 * El informe lo recibe otro propietario: la altura exacta y la unidad de una
 * operación ajena no son suyas para leer. Si no se reconoce una altura, se
 * devuelve la dirección hasta la primera coma.
 */
export function approximateAddress(address: string | null | undefined): string | null {
  const clean = (address ?? '').trim()
  if (!clean) return null
  // "11 de Septiembre 1888": el primer número con letras antes es la altura.
  const m = /^(.*?[^\d\s,].*?)\s+(?:n[°ºro.]*\s*)?(\d{2,5})(?!\d)/i.exec(clean)
  if (!m) return clean.split(',')[0]!.trim() || null
  const street = m[1]!.replace(/[\s,]+$/, '').replace(/\s+al$/i, '')
  return `${street} al ${Math.floor(Number(m[2]) / 100) * 100}`
}

/** Diferencia relativa de superficie; cubierta contra cubierta si están las dos. */
function areaGap(c: CrmComparableCandidate, t: CrmComparableTarget): number | null {
  const [a, b] = c.covered_area && t.covered_area
    ? [c.covered_area, t.covered_area]
    : [c.total_area ?? c.covered_area, t.total_area ?? t.covered_area]
  return a && b ? Math.abs(a - b) / b : null
}

function recencyPoints(closedAt: string | null, now: Date): number {
  const t = closedAt ? Date.parse(closedAt) : NaN
  if (Number.isNaN(t)) return 0
  const years = (now.getTime() - t) / YEAR_MS
  return years <= 0.5 ? 15 : years <= 1 ? 10 : years <= 2 ? 5 : 0
}

/**
 * Ordena los candidatos por parecido. Quedan afuera los de otro tipo, los que
 * no tienen ningún precio y los que difieren más de 50% en superficie.
 */
export function rankCrmComparables(
  candidates: CrmComparableCandidate[],
  target: CrmComparableTarget,
  opts: { now?: Date; limit?: number } = {},
): RankedCrmComparable[] {
  const now = opts.now ?? new Date()
  const hood = normalize(target.neighborhood)
  const type = typeKey(target.property_type)

  const ranked = candidates.flatMap((c): RankedCrmComparable[] => {
    if (c.source === 'propiedad' && c.id === target.exclude_property_id) return []
    if (!c.price && !c.closing_price_usd) return []
    if (type && c.property_type && typeKey(c.property_type) !== type) return []
    const gap = areaGap(c, target)
    if (gap !== null && gap > MAX_AREA_GAP) return []

    const sameHood = !!hood && normalize(c.neighborhood) === hood
    let score = sameHood ? 50 : 0
    if (gap !== null) score += Math.round(30 * (1 - gap / MAX_AREA_GAP))
    if (c.rooms && target.rooms) score += c.rooms === target.rooms ? 10 : Math.abs(c.rooms - target.rooms) === 1 ? 4 : 0
    if (c.closing_price_usd) score += 10
    score += recencyPoints(c.closed_at, now)
    return [{ ...c, public_address: approximateAddress(c.address), same_neighborhood: sameHood, score }]
  })
  ranked.sort((a, b) => b.score - a.score || (b.closed_at ?? '').localeCompare(a.closed_at ?? ''))

  // La misma venta puede estar en las dos bases: queda la mejor puntuada (la
  // que tiene precio de cierre).
  const seen = new Set<string>()
  return ranked
    .filter((c) => {
      const key = normalize(c.address)
      if (!key) return true
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, opts.limit ?? DEFAULT_LIMIT)
}
