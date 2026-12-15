/**
 * Datos propios de una tasación de ALQUILER (columna `appraisals.rental_json`).
 *
 * Todo es opcional: si un dato falta, el informe no muestra esa fila o tarjeta
 * (nunca un hueco, un guion ni un `$ 0`). `sanitizeRentalData` es la única
 * puerta de entrada: descarta claves desconocidas y valores de tipo incorrecto.
 */

export const APPRAISAL_OPERATION_TYPES = ['venta', 'alquiler'] as const
export type AppraisalOperationType = typeof APPRAISAL_OPERATION_TYPES[number]

export const APPRAISAL_CURRENCIES = ['USD', 'ARS'] as const
export type AppraisalCurrency = typeof APPRAISAL_CURRENCIES[number]

export function isOperationType(v: unknown): v is AppraisalOperationType {
  return typeof v === 'string' && (APPRAISAL_OPERATION_TYPES as readonly string[]).includes(v)
}
export function isCurrency(v: unknown): v is AppraisalCurrency {
  return typeof v === 'string' && (APPRAISAL_CURRENCIES as readonly string[]).includes(v)
}
/** Moneda por defecto según la operación: alquiler arranca en pesos. */
export function defaultCurrencyFor(op: AppraisalOperationType): AppraisalCurrency {
  return op === 'alquiler' ? 'ARS' : 'USD'
}

export interface RentalSurfaceWeights {
  covered: number
  semi: number
  uncovered: number
}

export interface RentalWhyPoint {
  title: string
  body: string
}

export interface AppraisalRentalData {
  // ── La propiedad ──
  unit?: string
  rooms?: number
  bathrooms?: number
  floor?: string
  orientation?: string
  age_years?: number
  parking?: string
  amenities?: string[]
  pets?: string
  // ── Costos mensuales ──
  expenses?: number
  services_monthly?: number
  taxes_monthly?: number
  // ── Precio y estrategia ──
  /** Mínimo para negociar. Sólo se publica si `show_min_price` es true. */
  min_price?: number
  show_min_price?: boolean
  trial_days?: number
  review_day?: number
  publication_date?: string
  why_points?: RentalWhyPoint[]
  /** "Cómo lo leemos": lectura del asesor sobre los comparables. */
  comparables_reading?: string
  /** Fuente de los avisos, ej. "Zonaprop, diciembre de 2026". */
  comparables_source?: string
  // ── Contrato propuesto ──
  adjustment_index?: string
  adjustment_frequency?: string
  term_months?: number
  deposit?: string
  administration?: string
  /** % de honorarios sobre el total del contrato (para el monto en pesos). */
  fee_pct?: number
  /** El asesor decide si se muestra el monto de honorarios calculado. */
  show_fee_amount?: boolean
  // ── Antes de publicar / vigencia ──
  pre_publication_tasks?: string[]
  appraisal_date?: string
  validity_days?: number
  /** Pesos de superficie de ESTA tasación (pisan los de la organización). */
  surface_weights?: RentalSurfaceWeights
}

export const RENTAL_DEFAULTS = { trial_days: 10, review_day: 30 } as const

const STRING_KEYS = [
  'unit', 'floor', 'orientation', 'parking', 'pets', 'publication_date',
  'comparables_reading', 'comparables_source',
  'adjustment_index', 'adjustment_frequency', 'deposit', 'administration',
  'appraisal_date',
] as const
const NUMBER_KEYS = [
  'rooms', 'bathrooms', 'age_years', 'expenses', 'services_monthly',
  'taxes_monthly', 'min_price', 'trial_days', 'review_day', 'term_months',
  'fee_pct', 'validity_days',
] as const
const BOOL_KEYS = ['show_min_price', 'show_fee_amount'] as const
const LIST_KEYS = ['amenities', 'pre_publication_tasks'] as const

const MAX_TEXT = 2000
const MAX_LIST = 20

function cleanText(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.trim()
  return t ? t.slice(0, MAX_TEXT) : undefined
}
function cleanNumber(v: unknown): number | undefined {
  if (v === null || v === undefined || v === '') return undefined
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/**
 * Normaliza lo que llega del cliente (o de la base) a `AppraisalRentalData`.
 * Devuelve `null` si no queda ningún dato útil.
 */
export function sanitizeRentalData(raw: unknown): AppraisalRentalData | null {
  let src: unknown = raw
  if (typeof src === 'string') {
    try { src = JSON.parse(src) } catch { return null }
  }
  if (!src || typeof src !== 'object' || Array.isArray(src)) return null
  const input = src as Record<string, unknown>
  const out: Record<string, unknown> = {}

  for (const k of STRING_KEYS) {
    const t = cleanText(input[k])
    if (t !== undefined) out[k] = t
  }
  for (const k of NUMBER_KEYS) {
    const n = cleanNumber(input[k])
    if (n !== undefined) out[k] = n
  }
  for (const k of BOOL_KEYS) {
    if (typeof input[k] === 'boolean') out[k] = input[k]
  }
  for (const k of LIST_KEYS) {
    if (Array.isArray(input[k])) {
      const list = (input[k] as unknown[]).map(cleanText).filter((x): x is string => !!x).slice(0, MAX_LIST)
      if (list.length) out[k] = list
    }
  }
  if (Array.isArray(input.why_points)) {
    const pts = (input.why_points as unknown[])
      .map((p) => {
        const o = (p ?? {}) as Record<string, unknown>
        const title = cleanText(o.title)
        const body = cleanText(o.body)
        return title && body ? { title, body } : null
      })
      .filter((x): x is RentalWhyPoint => !!x)
      .slice(0, 3)
    if (pts.length) out.why_points = pts
  }
  const w = input.surface_weights as Record<string, unknown> | undefined
  if (w && typeof w === 'object') {
    const covered = cleanNumber(w.covered)
    const semi = cleanNumber(w.semi)
    const uncovered = cleanNumber(w.uncovered)
    if (covered !== undefined && semi !== undefined && uncovered !== undefined
      && covered <= 1 && semi <= 1 && uncovered <= 1) {
      out.surface_weights = { covered, semi, uncovered }
    }
  }

  return Object.keys(out).length ? (out as AppraisalRentalData) : null
}
