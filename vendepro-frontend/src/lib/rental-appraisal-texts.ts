// Textos que el informe de alquiler arma solo a partir de los datos cargados.
// Son frases fijas con números calculados: no interviene la IA y, si falta un
// dato, la frase no sale. Lo que escribe el asesor siempre tiene prioridad.
import type { AppraisalContext } from '@/components/tasaciones/renderer/types'
import {
  MIN_COMPARABLES_FOR_AVERAGE, formatMoney, formatNumber, formatPct, summarizeRentalMarket,
} from './rental-appraisal-math'

export interface RentalTextInput {
  currency?: 'USD' | 'ARS' | null
  property_address?: string | null
  property_type?: string | null
  covered_area?: number | null
  strengths?: string | null
  weaknesses?: string | null
  suggested?: number | null
  test?: number | null
  trial_days?: number | null
  bathrooms?: number | null
  comparables: Array<{
    kind?: string | null
    price?: number | null
    covered_area?: number | null
    currency?: 'USD' | 'ARS' | null
    bathrooms?: number | null
    parking?: number | null
    zonaprop_url?: string | null
  }>
  /** Dato del barrio, ya validado (es el de la propiedad y tiene casos suficientes). */
  neighborhood?: { name: string; within_30: number; total: number } | null
  /** Fecha de la tasación (YYYY-MM-DD o ISO). */
  date?: string | null
}

const COUNT_WORDS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']
const word = (n: number) => COUNT_WORDS[n] ?? String(n)
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const PLURALS: Record<string, string> = {
  departamento: 'departamentos', depto: 'departamentos', casa: 'casas', ph: 'PH', local: 'locales', oficina: 'oficinas',
}

function lines(v: string | null | undefined): string[] {
  return (v ?? '').split(/\r?\n/).map((l) => l.replace(/^\s*[-•*·]\s*/, '').replace(/[.;,]+$/, '').trim()).filter(Boolean)
}

/** ["Zona", "Dos baños"] → "zona y dos baños". Respeta siglas ("SUM") y nombres propios ("Villa Urquiza"). */
function joinList(items: string[]): string {
  const low = items.map((s) => (/^([A-ZÁÉÍÓÚÑ]{2,}|\S+\s+[A-ZÁÉÍÓÚÑ])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1)))
  return low.length < 2 ? (low[0] ?? '') : `${low.slice(0, -1).join(', ')} y ${low[low.length - 1]}`
}

function counted(input: RentalTextInput) {
  const currency = input.currency ?? 'ARS'
  const list = input.comparables.filter((c) =>
    (c.kind ?? 'publicacion') === 'publicacion' && (c.currency ?? 'USD') === currency && Number(c.price) > 0)
  const market = summarizeRentalMarket({
    recommendedPrice: input.suggested, testPrice: input.test, coveredArea: input.covered_area, currency,
    comparables: list.map((c) => ({ price: c.price, covered_area: c.covered_area, currency })),
  })
  return { currency, list, market }
}

/** "Por qué este valor": comparables, propiedad y experiencia en el barrio. */
export function autoWhyPoints(input: RentalTextInput): Array<{ title: string; body: string }> {
  const out: Array<{ title: string; body: string }> = []
  const { currency, list, market } = counted(input)
  const min = formatMoney(market.minPrice, currency)
  const max = formatMoney(market.maxPrice, currency)
  if (list.length >= 2 && min && max) {
    const noun = PLURALS[(input.property_type ?? '').toLowerCase()] ?? 'propiedades'
    out.push({
      title: 'Los comparables',
      body: `Hay ${list.length} ${noun} similares ${min === max ? `publicados a ${min}` : `en publicación, entre ${min} y ${max}`}.`,
    })
  }
  const favor = lines(input.strengths)
  const against = lines(input.weaknesses)
  const property = [
    favor.length ? `Suma por ${joinList(favor)}.` : null,
    against.length ? `A tener en cuenta: ${joinList(against)}.` : null,
  ].filter(Boolean).join(' ')
  if (property) out.push({ title: 'Tu propiedad', body: property })

  const hood = input.neighborhood
  if (hood) {
    out.push({
      title: 'Nuestra experiencia en el barrio',
      body: `${formatNumber(hood.within_30)} de ${formatNumber(hood.total)} reservas en ${hood.name} se hicieron en 30 días o menos.`,
    })
  }
  return out
}

/** "Cómo lo leemos": baños contra los avisos y plan de precio. null si no hay qué decir. */
export function autoComparablesReading(input: RentalTextInput): string | null {
  const { currency, list, market } = counted(input)
  if (list.length < MIN_COMPARABLES_FOR_AVERAGE) return null
  const out: string[] = []

  const baths = list.map((c) => Number(c.bathrooms) || 0)
  const own = Number(input.bathrooms) || 0
  if (own > 0 && baths.every((b) => b > 0)) {
    const all = `Los ${word(list.length)} avisos tienen`
    const ownText = own === 1 ? 'uno' : word(own)
    if (baths.every((b) => b < own)) {
      out.push(`${all} ${baths.every((b) => b === 1) ? 'un solo baño' : 'menos baños'}; tu propiedad tiene ${ownText}.`)
    } else if (baths.every((b) => b > own)) {
      out.push(`${all} más baños que tu propiedad, que tiene ${ownText}.`)
    }
  }

  const suggested = formatMoney(input.suggested, currency)
  const test = formatMoney(input.test, currency)
  if (suggested && test && Number(input.test) > Number(input.suggested)) {
    const tone = market.test?.tone === 'in_line' ? ', en línea con la zona,' : ''
    out.push(`Sugerimos probar en ${test}${tone} y pasar a ${suggested} si no hay reserva en ${input.trial_days || 10} días.`)
  } else if (suggested && market.recommended) {
    const { tone, diffPct } = market.recommended
    out.push(tone === 'in_line'
      ? `Con ${suggested}, tu propiedad queda en línea con el promedio publicado.`
      : `Con ${suggested}, tu propiedad queda ${formatPct(diffPct)} por ${tone === 'below' ? 'debajo' : 'encima'} del promedio publicado.`)
  }
  return out.length ? out.join(' ') : null
}

/** Nombre del portal a partir del link del aviso. */
export function portalName(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes('zonaprop')) return 'Zonaprop'
    if (host.includes('argenprop')) return 'Argenprop'
    if (host.includes('mercadolibre')) return 'Mercado Libre'
    return null
  } catch {
    return null
  }
}

/** "Zonaprop, diciembre de 2026", según los links de los avisos. */
export function autoComparablesSource(input: RentalTextInput): string | null {
  const portals = [...new Set(input.comparables.map((c) => portalName(c.zonaprop_url)).filter((p): p is string => !!p))]
  if (portals.length === 0) return null
  const names = portals.length < 2 ? portals[0] : `${portals.slice(0, -1).join(', ')} y ${portals[portals.length - 1]}`
  const m = /^(\d{4})-(\d{2})/.exec(input.date ?? '')
  const month = m ? MONTHS[Number(m[2]) - 1] : null
  return month ? `${names}, ${month} de ${m![1]}` : names
}

/** "Preparada para" cuando nadie cargó un nombre. */
export function autoContactName(address: string | null | undefined): string | null {
  const a = (address ?? '').split(',')[0].trim()
  return a ? `Propietarios de ${a}` : null
}

/** Valor de prueba sugerido: el precio promedio de los avisos, redondeado. */
export function suggestTestPrice(avgPrice: number | null, currency: 'USD' | 'ARS'): number | null {
  if (avgPrice === null || !(avgPrice > 0)) return null
  const step = currency === 'ARS' ? 10000 : 10
  return Math.round(avgPrice / step) * step || null
}

/** Valor recomendado: $/m² promedio de los avisos × m² cubiertos, redondeado. */
export function suggestRecommendedPrice(
  avgPerM2: number | null, coveredArea: number | null | undefined, currency: 'USD' | 'ARS',
): number | null {
  return avgPerM2 && coveredArea ? suggestTestPrice(avgPerM2 * coveredArea, currency) : null
}

/** Arma la entrada de los textos a partir de una tasación del informe. */
export function textInputFromContext(
  a: AppraisalContext, neighborhood: RentalTextInput['neighborhood'] = null,
): RentalTextInput {
  const r = a.rental ?? {}
  return {
    currency: a.currency ?? 'ARS', property_address: a.property_address, property_type: a.property_type,
    covered_area: a.covered_area, strengths: a.swot?.strengths, weaknesses: a.swot?.weaknesses,
    suggested: a.prices?.suggested, test: a.prices?.test, trial_days: r.trial_days, bathrooms: r.bathrooms,
    comparables: a.comparables ?? [], neighborhood, date: r.appraisal_date ?? a.created_at ?? null,
  }
}
