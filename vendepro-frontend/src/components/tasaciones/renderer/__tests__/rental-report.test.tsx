import { splitCredentials } from '../blocks/rental/NumberedStepsBlock'
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TemplateRenderer } from '../TemplateRenderer'
import { getBlockCompleteness } from '../block-completeness'
import type { TemplateBlock, AppraisalContext } from '../types'
import { MOCK_APPRAISAL, MOCK_RENTAL_APPRAISAL } from '../../admin/MOCK_APPRAISAL'

// La plantilla de sistema real, leída de la migración que la siembra.
const MIGRATION = resolve(process.cwd(), '../vendepro-backend/migrations_v2/067_appraisal_template_alquiler.sql')
const sql = readFileSync(MIGRATION, 'utf8').split('\r\n').join('\n')
const start = sql.indexOf("'[\n") + 1
const end = sql.indexOf("\n  ]'") + 4
const SYSTEM_BLOCKS: TemplateBlock[] = JSON.parse(sql.slice(start, end).split("''").join("'"))

const METRICS = {
  title: 'Nuestras métricas para alquilar', base_count: 33, base_label: 'departamentos que llegaron a reserva',
  median_days: 14, pct_within_30: 85, neighborhood: { name: 'Villa Urquiza', within_30: 16, total: 18 },
  buckets: [{ label: 'Hasta 7 días', count: 11 }, { label: 'Más de 30 días', count: 5, accent: true }],
}
const withData = (id: string, data: Record<string, unknown>) =>
  SYSTEM_BLOCKS.map((b) => (b.id === id ? { ...b, data: { ...b.data, ...data } } : b))

function report(appraisal: AppraisalContext, blocks: TemplateBlock[] = SYSTEM_BLOCKS) {
  const { container } = render(<TemplateRenderer snapshot={blocks} appraisal={appraisal} />)
  return { container, text: container.textContent ?? '' }
}
const rental = (patch: Partial<AppraisalContext> = {}): AppraisalContext => ({ ...MOCK_RENTAL_APPRAISAL, ...patch })

/** Lo que nunca puede llegar al propietario. */
function expectNoHoles(text: string) {
  expect(text).not.toMatch(/\[[^\]]*\]/)
  expect(text).not.toContain('null')
  expect(text).not.toContain('undefined')
  expect(text).not.toContain('NaN')
  expect(text).not.toMatch(/\$\s?0(?![.,\d])/)
  expect(text).not.toContain('—')
}

describe('plantilla de sistema "Alquiler"', () => {
  it('no trae cifras ni datos de ninguna inmobiliaria', () => {
    expect(sql).not.toMatch(/marcela|genta|urquiza|4,15|4\.15|3906/i)
    expect(SYSTEM_BLOCKS.map((b) => b.type)).toEqual([
      'cover', 'rental_value', 'property_data', 'comparables_list', 'rental_strategy',
      'rental_metrics', 'services_grid', 'numbered_steps', 'rental_conditions', 'numbered_steps',
    ])
  })
})

describe('informe de alquiler', () => {
  it('muestra los valores en pesos y las cuentas del ejemplo', () => {
    const { text } = report(rental())
    expect(text).toContain('$ 950.000')
    expect(text).toContain('$ 1.050.000')
    expect(text).toContain('$ 23.919 / m²')
    expect(text).toContain('$ 21.839 / m²')
    expect(text).toContain('9,5% por debajo del promedio publicado')
    expect(text).toContain('45,5 m²')
    expect(text).not.toContain('USD')
    expectNoHoles(text)
  })

  it('sin expensas ni servicios: "Más de" y nunca un total inventado', () => {
    const { text } = report(rental())
    expect(text).toContain('Más de $ 950.000')
    expect(text).toContain('Según liquidación')
  })

  it('con expensas y servicios cargados suma el mes vacío completo', () => {
    const { text } = report(rental({ rental: { ...MOCK_RENTAL_APPRAISAL.rental, expenses: 180000, services_monthly: 45000 } }))
    expect(text).toContain('$ 1.175.000')
    expect(text).not.toContain('Más de')
  })

  it('con 2 comparables no calcula promedio ni compara con el mercado', () => {
    const { text } = report(rental({ comparables: MOCK_RENTAL_APPRAISAL.comparables.slice(0, 2) }))
    expect(text).toContain('$ 24.975 por m²')
    expect(text).not.toContain('Promedio')
    expect(text).not.toContain('promedio publicado')
    expectNoHoles(text)
  })

  it('sin métricas esa página no sale; con menos de 10 casos tampoco', () => {
    expect(report(rental()).text).not.toContain('Nuestras métricas para alquilar')
    expect(report(rental(), withData('b-rental-metrics', { ...METRICS, base_count: 9 })).text).not.toContain('Nuestras métricas')
    const full = report(rental(), withData('b-rental-metrics', METRICS)).text
    expect(full).toContain('Nuestras métricas para alquilar')
    expect(full).toContain('16 de 18')
  })

  it('el dato del barrio sólo aparece si es el barrio de la propiedad', () => {
    const { text } = report(rental({ neighborhood: 'Palermo' }), withData('b-rental-metrics', METRICS))
    expect(text).toContain('14 días')
    expect(text).not.toContain('16 de 18')
  })

  it('sin honorarios cargados no muestra porcentaje ni monto', () => {
    const { text } = report(rental())
    const page = text.slice(text.indexOf('Condiciones de trabajo'), text.indexOf('¿Cómo seguimos?'))
    expect(page).toContain('Qué necesitamos para empezar')
    expect(page).not.toContain('%')
    expect(page).not.toContain('$')
  })

  it('si la plantilla no trae honorarios, muestra el porcentaje cargado en la tasación', () => {
    const { text } = report(rental({ rental: { ...MOCK_RENTAL_APPRAISAL.rental, fee_pct: 4.15, show_fee_amount: true } }))
    const page = text.slice(text.indexOf('Condiciones de trabajo'), text.indexOf('¿Cómo seguimos?'))
    expect(page).toContain('4,15%')
    expect(page).toContain('$ 946.200')
  })

  it('el monto de honorarios sólo aparece si el asesor lo activa', () => {
    const blocks = withData('b-rental-conditions', { main_fee: { label: 'Honorarios', pct: 4.15, note: 'del total del contrato.' } })
    const off = report(rental({ rental: { ...MOCK_RENTAL_APPRAISAL.rental, fee_pct: 4.15 } }), blocks).text
    expect(off).toContain('4,15%')
    expect(off).not.toContain('$ 946.200')
    const on = report(rental({ rental: { ...MOCK_RENTAL_APPRAISAL.rental, fee_pct: 4.15, show_fee_amount: true } }), blocks).text
    expect(on).toContain('$ 946.200')
  })

  it('sin textos escritos, los motivos y la lectura salen de los datos', () => {
    const { why_points, comparables_reading, comparables_source, ...rest } = MOCK_RENTAL_APPRAISAL.rental ?? {}
    const { text } = report(rental({ rental: rest, contact_name: null }), withData('b-rental-metrics', METRICS))
    expect(text).toContain('similares en publicación, entre $ 999.000 y $ 1.100.000.')
    expect(text).toContain('Cómo lo leemos')
    expect(text).toContain('Propietarios de ')
    expectNoHoles(text)
  })

  it('lo que escribe el asesor le gana al texto automático', () => {
    const { text } = report(rental({ rental: { ...MOCK_RENTAL_APPRAISAL.rental, why_points: [{ title: 'Mi motivo', body: 'Mi texto.' }], comparables_reading: 'Mi lectura.' } }))
    expect(text).toContain('Mi motivo')
    expect(text).toContain('Mi lectura.')
    expect(text).not.toContain('similares en publicación')
  })

  it('la página de servicios muestra un ícono por servicio y los logos cargados', () => {
    const { container, text } = report(rental(), withData('b-showcase', { portals_logos: ['https://x.test/logo.png'], portals_text: 'Más portales' }))
    expect(text).toContain('Dónde la publicamos')
    expect(container.querySelector('img[src="https://x.test/logo.png"]')).not.toBeNull()
    expect(container.querySelectorAll('li svg').length).toBeGreaterThanOrEqual(4)
  })

  it('la leyenda legal de la portada se repite en el cierre', () => {
    const { text } = report(rental(), withData('b-cover', { legal_text: 'Leyenda legal.' }))
    expect(text.split('Leyenda legal.').length - 1).toBe(2)
  })

  it('la matrícula sólo va bajo el nombre de su titular', () => {
    const lines = ['Ana Pérez · Corredora matriculada N° 123', 'Calle 1, Barrio']
    expect(splitCredentials(lines, 'Ana Pérez')).toEqual({ credentials: ['Corredora matriculada N° 123'], others: ['Calle 1, Barrio'] })
    expect(splitCredentials(lines, 'Juan Gómez')).toEqual({ credentials: [], others: lines })
    expect(splitCredentials(lines, null)).toEqual({ credentials: [], others: lines })
  })

  it('sin metros cubiertos no publica una ponderada equivocada', () => {
    const { text } = report(rental({ covered_area: null, semi_area: null, total_area: 62, weighted_area: 15.5 }))
    expect(text).toContain('62 m²')
    expect(text).not.toContain('15,5')
    expect(text).not.toContain('Superficie descubierta')
    expect(text).not.toContain('Superficie ponderada')
    expectNoHoles(text)
  })

  it('sin valores cargados no publica las páginas de valor ni de estrategia', () => {
    const empty = rental({ prices: { suggested: null, test: null, expected_close: null, usd_per_m2: null }, comparables: [] })
    const { text } = report(empty)
    expect(text).not.toContain('El valor que recomendamos')
    expect(text).not.toContain('Cómo vamos a manejar el precio')
    expectNoHoles(text)
    const value = SYSTEM_BLOCKS.find((b) => b.type === 'rental_value')!
    expect(getBlockCompleteness(value, empty).complete).toBe(false)
  })

  it('nunca muestra teléfono ni email del propietario', () => {
    const { text } = report(rental({ contact_name: 'Juan Pérez' }))
    expect(text).toContain('Juan Pérez')
    expect(text).not.toContain('propietario@')
  })
})

describe('venta no cambia', () => {
  it('una tasación de venta sigue usando los bloques de venta', () => {
    const blocks: TemplateBlock[] = [
      { id: 'c', type: 'cover', binding_mode: 'tasacion', include_in_pdf: true, sort_order: 0, data: { title: 'Tasación' } },
      { id: 'p', type: 'property_data', binding_mode: 'tasacion', include_in_pdf: true, sort_order: 1, data: { title: 'Datos' } },
    ]
    const { text } = report(MOCK_APPRAISAL, blocks)
    expect(text).not.toContain('Preparada para')
    expect(text).not.toContain('Antes de publicar')
  })
})
