import { apiFetch } from '@/lib/api'
import type { AppraisalComparable } from '../renderer/types'

/** Comparable que la inmobiliaria ya tiene (cierre real o propiedad del CRM). */
export interface CrmComparable {
  id: string
  source: 'cierre' | 'propiedad'
  /** Dirección completa: sólo para reconocerla en pantalla. */
  address: string | null
  /** La que va al informe, sin altura exacta ni unidad. */
  public_address: string | null
  neighborhood: string | null
  property_type: string | null
  covered_area: number | null
  total_area: number | null
  rooms: number | null
  bathrooms: number | null
  parking: number | null
  age: number | null
  currency: 'USD' | 'ARS'
  price: number | null
  closing_price_usd: number | null
  closed_at: string | null
  image_url: string | null
  same_neighborhood?: boolean
  operation?: 'venta' | 'alquiler'
  /** Sólo al leer una propiedad por su link: si ya está vendida. */
  sold?: boolean
}

/** Comparable todavía sin guardar. `crm_ref` dice de dónde salió y no se persiste. */
export type ComparableRowData = Omit<AppraisalComparable, 'id' | 'appraisal_id' | 'sort_order'> & { sort_order?: number; crm_ref?: string }

export const crmRef = (c: Pick<CrmComparable, 'source' | 'id'>) => `${c.source}:${c.id}`

/**
 * Comparable del CRM → fila de la tasación. `sold` dice si la operación se
 * cerró: una vendida entra como venta aunque falte el precio de cierre (queda
 * vacío y el informe dice "cierre no informado": nunca se supone a cuánto
 * cerró). Antes entraba como publicación, y una venta real se leía como un
 * aviso activo.
 */
export function rowFromCrm(c: CrmComparable, operation: 'venta' | 'alquiler', sold = false): ComparableRowData {
  const isSale = operation === 'venta' && (sold || !!c.closing_price_usd)
  const closed = isSale && !!c.closing_price_usd
  return {
    crm_ref: crmRef(c),
    kind: isSale ? 'venta' : 'publicacion',
    zonaprop_url: null,
    address: c.public_address ?? c.neighborhood,
    total_area: c.total_area,
    covered_area: c.covered_area,
    price: c.price,
    usd_per_m2: null,
    days_on_market: null,
    views_per_day: null,
    age: c.age,
    closing_price_usd: closed ? c.closing_price_usd : null,
    closed_at: isSale ? c.closed_at : null,
    source_sold_property_id: isSale && c.source === 'cierre' ? c.id : null,
    currency: c.currency,
    rooms: c.rooms,
    bathrooms: c.bathrooms,
    parking: c.parking,
    image_url: c.image_url,
  }
}

export interface CrmComparableQuery {
  operation: 'venta' | 'alquiler'
  neighborhood?: string | null
  property_type?: string | null
  covered_area?: number | null
  total_area?: number | null
  rooms?: number | null
  exclude_property_id?: string | null
}

async function readOrThrow(res: Response, fallback: string): Promise<any> {
  const data = (await res.json().catch(() => null)) as any
  if (!res.ok) throw new Error(data?.error ?? fallback)
  return data
}

export async function suggestCrmComparables(q: CrmComparableQuery): Promise<CrmComparable[]> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) if (v !== null && v !== undefined && v !== '') qs.set(k, String(v))
  const data = await readOrThrow(await apiFetch('properties', `/appraisals/crm-comparables?${qs}`), 'No pudimos buscar comparables en el CRM.')
  return Array.isArray(data) ? data : []
}

/** Link de una propiedad de este mismo CRM → su id. Cualquier otro link → null. */
export function crmPropertyIdFromUrl(url: string, host: string): string | null {
  try {
    const u = new URL(url)
    const m = /^\/propiedades\/([\w-]+)/.exec(u.pathname)
    return u.host === host && m && !['nueva', 'pipeline'].includes(m[1]) ? m[1] : null
  } catch { return null }
}

export async function readCrmComparable(id: string, operation: 'venta' | 'alquiler'): Promise<ComparableRowData> {
  const c = (await readOrThrow(
    await apiFetch('properties', `/appraisals/crm-comparables/${encodeURIComponent(id)}`),
    'No pudimos leer esa propiedad.',
  )) as CrmComparable
  if (c.operation && c.operation !== operation) {
    throw new Error(`esa propiedad está en ${c.operation}, no sirve para comparar ${operation === 'venta' ? 'una venta' : 'un alquiler'}`)
  }
  return rowFromCrm(c, operation, c.sold === true)
}
