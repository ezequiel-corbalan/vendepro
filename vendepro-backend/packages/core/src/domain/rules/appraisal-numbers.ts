import { ValidationError } from '../errors/validation-error'

// Superficies y precios de una tasación. La pantalla ya los valida; esto es la
// red de abajo: ningún cliente puede guardar metros o precios negativos, ni una
// cubierta + semicubierta mayor que el total.

const AREAS = {
  covered_area: 'La superficie cubierta',
  total_area: 'La superficie total',
  semi_area: 'La superficie semicubierta',
  weighted_area: 'La superficie ponderada',
} as const
const PRICES = {
  suggested_price: 'El precio sugerido',
  test_price: 'El precio de prueba',
  expected_close_price: 'El precio de cierre',
  usd_per_m2: 'El valor por m²',
} as const

type Numbers = Partial<Record<keyof typeof AREAS | keyof typeof PRICES, unknown>>

const given = (v: unknown) => v !== null && v !== undefined && v !== ''

function assertNotNegative(data: Record<string, unknown>, labels: Record<string, string>): void {
  for (const [key, label] of Object.entries(labels)) {
    const v = data[key]
    if (!given(v)) continue
    const n = Number(v)
    if (!Number.isFinite(n)) throw new ValidationError(`${label} no es un número válido`)
    if (n < 0) throw new ValidationError(`${label} no puede ser negativo`)
  }
}

/** Sólo mira los campos presentes: sirve igual para crear y para editar. */
export function assertAppraisalNumbers(data: Numbers): void {
  assertNotNegative(data as Record<string, unknown>, AREAS)
  assertNotNegative(data as Record<string, unknown>, PRICES)
}

/** Cubierta + semicubierta no puede superar el total (cuando el total se cargó). */
export function assertSurfacesFit(a: { covered_area?: unknown; semi_area?: unknown; total_area?: unknown }): void {
  const total = Number(a.total_area) || 0
  if (total <= 0) return
  const built = (Number(a.covered_area) || 0) + (Number(a.semi_area) || 0)
  if (built > total) {
    throw new ValidationError(`La superficie cubierta más la semicubierta (${built} m²) supera el total (${total} m²)`)
  }
}

const COMPARABLE = {
  total_area: 'La superficie total del comparable',
  covered_area: 'La superficie cubierta del comparable',
  price: 'El precio del comparable',
  closing_price_usd: 'El precio de cierre del comparable',
  usd_per_m2: 'El valor por m² del comparable',
  expenses: 'Las expensas del comparable',
} as const

export function assertComparableNumbers(data: Partial<Record<keyof typeof COMPARABLE, unknown>>): void {
  assertNotNegative(data as Record<string, unknown>, COMPARABLE)
}
