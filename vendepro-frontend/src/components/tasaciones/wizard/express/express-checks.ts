import type { WizardState } from '../use-wizard-form'

export interface ExpressChecks {
  /** Sin esto el informe saldría con huecos: no se publica. */
  blocking: string[]
  /** Conviene completarlo, pero no frena. */
  advice: string[]
}

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many.replace('#', String(n)))

export function expressChecks(s: WizardState): ExpressChecks {
  const venta = s.operation_type === 'venta'
  const blocking: string[] = []
  const advice: string[] = []
  if (!s.property.address.trim()) blocking.push('la dirección')
  if (!s.property.covered_area && s.property.property_type !== 'terreno') advice.push('los m² cubiertos')
  if (!s.details.suggested_price) blocking.push(venta ? 'el precio sugerido' : 'el valor recomendado')
  if (venta && s.comparables.length === 0) blocking.push('al menos un comparable')
  const incomplete = s.comparables.filter((c) => !c.address || !(c.kind === 'venta' ? c.closing_price_usd : c.price)).length
  if (incomplete > 0) blocking.push(plural(incomplete, 'precio o dirección en un comparable', 'precio o dirección en # comparables'))
  if (venta) {
    const d = s.details
    const empty = [d.strengths, d.weaknesses, d.opportunities, d.threats].filter((v) => !v?.trim()).length
    if (empty === 4) advice.push('el FODA')
    else if (empty > 0) advice.push(plural(empty, 'un cuadro del FODA', '# cuadros del FODA'))
    if (d.suggested_price && (!d.test_price || !d.expected_close_price)) advice.push('los precios de prueba y de cierre')
  }
  return { blocking, advice }
}
