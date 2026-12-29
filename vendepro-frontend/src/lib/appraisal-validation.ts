// Lo que una tasación no puede tener en sus números: metros o precios
// negativos, y una cubierta + semicubierta mayor que el total. El backend
// repite estas reglas (`appraisal-numbers.ts`): si cambian allá, cambian acá.

export interface SurfaceInput {
  covered_area?: number | null
  semi_area?: number | null
  total_area?: number | null
}
export type SurfaceErrors = Partial<Record<keyof SurfaceInput, string>>

const NEGATIVE = 'No puede ser negativo.'
const neg = (v: number | null | undefined) => typeof v === 'number' && v < 0
const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/** Error de cada campo de superficie, para mostrarlo al lado. Vacío = todo bien. */
export function surfaceErrors(p: SurfaceInput): SurfaceErrors {
  const errors: SurfaceErrors = {}
  for (const k of ['covered_area', 'semi_area', 'total_area'] as const) if (neg(p[k])) errors[k] = NEGATIVE
  if (Object.keys(errors).length > 0) return errors
  const total = p.total_area ?? 0
  const built = (p.covered_area ?? 0) + (p.semi_area ?? 0)
  if (total > 0 && built > total) {
    errors.total_area = p.semi_area
      ? `La cubierta más la semicubierta suman ${fmt(built)} m²: el total no puede ser menor.`
      : `La cubierta es de ${fmt(built)} m²: el total no puede ser menor.`
  }
  return errors
}

export const hasSurfaceErrors = (p: SurfaceInput) => Object.keys(surfaceErrors(p)).length > 0

/** Un precio cargado tiene que ser mayor que cero. Vacío no es un error. */
export function priceError(v: number | null | undefined): string | undefined {
  if (v === null || v === undefined) return undefined
  if (v < 0) return NEGATIVE
  if (v === 0) return 'Tiene que ser mayor que cero.'
  return undefined
}

/** USD/m² que sale de la cuenta; sin precio o metros válidos queda vacío. */
export function autoUsdPerM2(price: number | null | undefined, area: number | null | undefined): number | null {
  return typeof price === 'number' && price > 0 && typeof area === 'number' && area > 0 ? Math.round(price / area) : null
}
