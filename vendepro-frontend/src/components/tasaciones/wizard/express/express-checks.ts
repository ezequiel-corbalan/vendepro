import { hasSurfaceErrors, priceError } from '@/lib/appraisal-validation'
import type { WizardState } from '../use-wizard-form'

export interface ExpressChecks {
  /** Sin esto el informe saldría con huecos: no se publica. */
  blocking: string[]
  /** Conviene completarlo, pero no frena. */
  advice: string[]
  /** Datos que no pueden ser: no se guarda ni se publica hasta corregirlos. */
  invalid: string[]
  /** Cosas del informe que conviene saber antes de publicar. Frases completas. */
  warnings: string[]
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('#', String(n)))

export interface ReportContext {
  /** Bloques de la plantilla elegida; null si todavía no se sabe. */
  templateBlocks?: Array<{ type: string }> | null
  /** Si la inmobiliaria cargó su logo; null si no se sabe. */
  orgHasLogo?: boolean | null
}

export function expressChecks(s: WizardState, report: ReportContext = {}): ExpressChecks {
  const venta = s.operation_type === 'venta'
  const blocking: string[] = []
  const advice: string[] = []
  const invalid: string[] = []
  const pos = (n: number | null | undefined) => typeof n === 'number' && n > 0
  if (hasSurfaceErrors(s.property)) invalid.push('los metros de la propiedad')
  const d0 = s.details
  const prices = venta
    ? [d0.suggested_price, d0.test_price, d0.expected_close_price, d0.usd_per_m2]
    : [d0.suggested_price, d0.test_price, s.rental.min_price]
  if (prices.some((v) => priceError(v))) invalid.push(venta ? 'los precios (tienen que ser mayores que cero)' : 'los valores (tienen que ser mayores que cero)')
  if (s.comparables.some((c) => [c.price, c.closing_price_usd, c.total_area, c.covered_area, c.usd_per_m2].some((v) => typeof v === 'number' && v < 0))) {
    invalid.push('los números negativos de un comparable')
  }
  if (!s.property.address.trim()) blocking.push('la dirección')
  if (!s.property.covered_area && s.property.property_type !== 'terreno') advice.push('los m² cubiertos')
  if (!pos(s.details.suggested_price) && !priceError(s.details.suggested_price)) blocking.push(venta ? 'el precio sugerido' : 'el valor recomendado')
  if (venta && s.comparables.length === 0) blocking.push('al menos un comparable')
  // Una vendida sin el cierre cargado vale por su precio publicado.
  const incomplete = s.comparables.filter((c) => !c.address || !(c.kind === 'venta' ? pos(c.closing_price_usd) || pos(c.price) : pos(c.price))).length
  if (incomplete > 0) blocking.push(plural(incomplete, 'precio o dirección en un comparable', 'precio o dirección en # comparables'))
  if (venta) {
    const d = s.details
    const empty = [d.strengths, d.weaknesses, d.opportunities, d.threats].filter((v) => !v?.trim()).length
    if (empty === 4) advice.push('el FODA')
    else if (empty > 0) advice.push(plural(empty, 'un cuadro del FODA', '# cuadros del FODA'))
    if (d.suggested_price && (!d.test_price || !d.expected_close_price)) advice.push('los precios de prueba y de cierre')
  }
  const warnings: string[] = []
  const blocks = s.template_id ? report.templateBlocks : null
  if (blocks && blocks.length === 0) {
    warnings.push('La plantilla elegida está vacía: el informe sale en el formato básico, sin las secciones del modelo. Elegí otra plantilla.')
  } else if (venta && blocks && s.comparables.length > 0 && !blocks.some((b) => b.type === 'comparables_list')) {
    warnings.push('La plantilla elegida no tiene la sección de comparables: los que cargaste no van a salir en el informe.')
  }
  if (report.orgHasLogo === false) {
    warnings.push('Falta el logo de la inmobiliaria: el informe sale sólo con el nombre. Se carga en Configuración → Marca.')
  }
  return { blocking, advice, invalid, warnings }
}
