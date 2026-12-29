// Errores detectados probando "Nueva tasación" (dic-2026). Datos base: venta,
// departamento, cubierta 60, total 70, semicubierta 4, precio USD 150.000.
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { autoUsdPerM2, priceError, surfaceErrors } from '@/lib/appraisal-validation'
import { calcWeightedArea } from '@/lib/surface-weights'
import { comparableArea } from '@/lib/sale-appraisal-math'
import { expressChecks } from '../express/express-checks'
import { unfilledAfterDraft } from '../express/SwotDraft'
import { isEmptyTemplate, pickTemplate, templateLabels } from '../express/TemplateSelect'
import { initialState, wizardReducer, type WizardState } from '../use-wizard-form'
import { emptyListingRow } from '../../shared/ListingIntake'
import { rowFromCrm, type CrmComparable } from '../../shared/crm-comparables'
import PublicAppraisalShell from '../../legacy/PublicAppraisalShell'

const comp = (address: string, price = 100000) => ({ ...emptyListingRow('USD'), address, price })
const BASE: WizardState = {
  ...initialState,
  property: { address: 'Calle Falsa 123', neighborhood: 'Palermo', property_type: 'departamento', covered_area: 60, total_area: 70, semi_area: 4 },
  details: { suggested_price: 150000, usd_per_m2: 2326, strengths: 'a', weaknesses: 'b', opportunities: 'c', threats: 'd' },
  comparables: [comp('A'), comp('B'), comp('C'), comp('D')],
}

describe('no romper: las cuentas de siempre', () => {
  it('ponderada 64,5 m² y USD/m² 2.326 con los datos base', () => {
    expect(calcWeightedArea(60, 4, 70)).toBe(64.5)
    expect(autoUsdPerM2(150000, comparableArea(BASE.property))).toBe(2326)
    expect(surfaceErrors(BASE.property)).toEqual({})
    expect(expressChecks(BASE).invalid).toEqual([])
    expect(expressChecks(BASE).blocking).toEqual([])
  })
  it('en venta, sin comparables no se publica', () => {
    expect(expressChecks({ ...BASE, comparables: [] }).blocking).toContain('al menos un comparable')
  })
})

describe('1. valores negativos', () => {
  const bad: WizardState = { ...BASE, property: { ...BASE.property, covered_area: -60, total_area: 50 }, details: { ...BASE.details, suggested_price: -150000 } }
  it('cada campo dice su error', () => {
    expect(surfaceErrors(bad.property).covered_area).toMatch(/negativo/)
    expect(priceError(-150000)).toMatch(/negativo/)
    expect(priceError(0)).toMatch(/mayor que cero/)
    expect(priceError(null)).toBeUndefined()
    expect(priceError(150000)).toBeUndefined()
  })
  it('no dice "los datos están completos" ni deja publicar', () => {
    const r = expressChecks(bad)
    expect(r.invalid).toEqual(['los metros de la propiedad', 'los precios (tienen que ser mayores que cero)'])
  })
  it('un precio de prueba o de cierre negativo también frena', () => {
    expect(expressChecks({ ...BASE, details: { ...BASE.details, test_price: -1 } }).invalid).toHaveLength(1)
    expect(expressChecks({ ...BASE, details: { ...BASE.details, expected_close_price: -1 } }).invalid).toHaveLength(1)
  })
  it('en alquiler, el valor negativo frena igual', () => {
    const r = expressChecks({ ...BASE, operation_type: 'alquiler', currency: 'ARS', details: { suggested_price: -500000 } })
    expect(r.invalid).toEqual(['los valores (tienen que ser mayores que cero)'])
  })
})

describe('2. superficies incoherentes', () => {
  it('cubierta 60 + semicubierta 4 con total 50 es un error del total', () => {
    const e = surfaceErrors({ covered_area: 60, semi_area: 4, total_area: 50 })
    expect(e.total_area).toMatch(/64 m²/)
    expect(expressChecks({ ...BASE, property: { ...BASE.property, total_area: 50 } }).invalid).toEqual(['los metros de la propiedad'])
  })
  it('sin total cargado, o con el total justo, no hay error', () => {
    expect(surfaceErrors({ covered_area: 60, semi_area: 4 })).toEqual({})
    expect(surfaceErrors({ covered_area: 60, semi_area: 4, total_area: 64 })).toEqual({})
  })
})

describe('3 y 4. cada operación guarda lo suyo', () => {
  const toRent = wizardReducer({ ...BASE, template_id: 'tpl-venta' }, { type: 'set_operation', operation: 'alquiler' })
  it('al pasar a alquiler arranca sin comparables, sin precio y en pesos', () => {
    expect(toRent.comparables).toEqual([])
    expect(toRent.currency).toBe('ARS')
    expect(toRent.details.suggested_price).toBeNull()
    expect(toRent.details.usd_per_m2).toBeNull()
    // El precio de venta en dólares no pasa como alquiler en pesos: falta cargarlo.
    expect(expressChecks(toRent).blocking).toContain('el valor recomendado')
  })
  it('la propiedad y el FODA se conservan', () => {
    expect(toRent.property).toEqual(BASE.property)
    expect(toRent.details.strengths).toBe('a')
  })
  it('al volver a venta recupera los 4 comparables, el precio, la moneda y la plantilla', () => {
    const rent = wizardReducer(
      wizardReducer(toRent, { type: 'patch_details', patch: { suggested_price: 900000 } }),
      { type: 'add_comparable', comparable: { ...emptyListingRow('ARS'), address: 'Alquiler 1', price: 850000 } },
    )
    const back = wizardReducer(rent, { type: 'set_operation', operation: 'venta' })
    expect(back.comparables.map((c) => c.address)).toEqual(['A', 'B', 'C', 'D'])
    expect(back.details.suggested_price).toBe(150000)
    expect(back.details.usd_per_m2).toBe(2326)
    expect(back.currency).toBe('USD')
    expect(back.template_id).toBe('tpl-venta')
    // Y lo de alquiler queda guardado para la próxima vuelta.
    const again = wizardReducer(back, { type: 'set_operation', operation: 'alquiler' })
    expect(again.comparables.map((c) => c.address)).toEqual(['Alquiler 1'])
    expect(again.details.suggested_price).toBe(900000)
    expect(again.currency).toBe('ARS')
  })
})

describe('5. USD/m² al día', () => {
  it('sin precio o metros válidos queda vacío', () => {
    expect(autoUsdPerM2(-150000, 64.5)).toBeNull()
    expect(autoUsdPerM2(150000, null)).toBeNull()
    expect(autoUsdPerM2(150000, -30.5)).toBeNull()
    expect(autoUsdPerM2(0, 64.5)).toBeNull()
  })
  it('el que escribe el asesor queda marcado como suyo; si lo borra, vuelve a calcularse', () => {
    const typed = wizardReducer(BASE, { type: 'patch_details', patch: { usd_per_m2: 2500 } })
    expect(typed.usd_per_m2_manual).toBe(true)
    // Cambiar el precio no lo desmarca: no se pisa.
    expect(wizardReducer(typed, { type: 'patch_details', patch: { suggested_price: 160000 } }).usd_per_m2_manual).toBe(true)
    expect(wizardReducer(typed, { type: 'patch_details', patch: { usd_per_m2: null } }).usd_per_m2_manual).toBe(false)
  })
  it('el que pone la cuenta (junto con el precio) no cuenta como escrito a mano', () => {
    const auto = wizardReducer(BASE, { type: 'patch_details', patch: { suggested_price: 150000, usd_per_m2: 2326 } })
    expect(auto.usd_per_m2_manual).toBe(false)
  })
})

describe('6. vendidas del CRM', () => {
  const sold: CrmComparable = {
    id: 'p1', source: 'propiedad', address: 'Calle Uno 1234', public_address: 'Calle Uno al 1200', neighborhood: 'Barrio Uno',
    property_type: 'departamento', covered_area: 50, total_area: 58, rooms: 3, bathrooms: null, parking: null, age: null,
    currency: 'USD', price: 130000, closing_price_usd: null, closed_at: '2026-09-10', image_url: null,
  }
  it('una vendida sin cierre cargado entra como venta, con el cierre vacío', () => {
    expect(rowFromCrm(sold, 'venta', true)).toMatchObject({ kind: 'venta', price: 130000, closing_price_usd: null, closed_at: '2026-09-10' })
  })
  it('y no frena la publicación: vale por su precio publicado', () => {
    const r = expressChecks({ ...BASE, comparables: [rowFromCrm(sold, 'venta', true)] })
    expect(r.blocking).toEqual([])
  })
  it('una propiedad todavía en venta sigue siendo una publicación', () => {
    expect(rowFromCrm(sold, 'venta', false).kind).toBe('publicacion')
  })
})

describe('7. FODA: qué quedó sin completar', () => {
  it('nombra el cuadro que la IA dejó vacío', () => {
    expect(unfilledAfterDraft({}, { strengths: 'a', weaknesses: 'b', opportunities: 'c' }, 'venta')).toEqual(['Amenazas'])
  })
  it('si el asesor ya lo había escrito, no avisa', () => {
    expect(unfilledAfterDraft({ threats: 'mío' }, { strengths: 'a', weaknesses: 'b', opportunities: 'c' }, 'venta')).toEqual([])
  })
  it('en alquiler sólo mira los dos cuadros que usa', () => {
    expect(unfilledAfterDraft({}, { strengths: 'a' }, 'alquiler')).toEqual(['A tener en cuenta'])
  })
})

describe('8. plantillas', () => {
  const list = [
    { id: 'a', name: 'tasacion modelo', is_system: false, blocks: [], created_at: '2026-12-20T10:00:00Z' },
    { id: 'b', name: 'tasacion modelo', is_system: false, blocks: [], created_at: '2026-12-22T10:00:00Z' },
    { id: 's', name: 'Venta — Completa', is_system: true, blocks: [{ type: 'cover' }], created_at: '2026-12-17T10:00:00Z' },
  ]
  it('dos con el mismo nombre se distinguen por la fecha; la única no cambia', () => {
    const l = templateLabels(list)
    expect(l.get('a')).toBe('tasacion modelo (creada el 20/12/2026 · vacía)')
    expect(l.get('b')).toBe('tasacion modelo (creada el 22/12/2026 · vacía)')
    expect(l.get('s')).toBe('Venta — Completa')
  })
  it('mismo nombre y mismo día: se numeran', () => {
    const l = templateLabels([{ ...list[0], blocks: [{}] }, { ...list[0], id: 'c', blocks: [{}] }])
    expect(l.get('a')).toBe('tasacion modelo (creada el 20/12/2026)')
    expect(l.get('c')).toBe('tasacion modelo (creada el 20/12/2026, n.º 2)')
  })
  it('una plantilla vacía no queda elegida sola', () => {
    expect(isEmptyTemplate(list[0])).toBe(true)
    expect(pickTemplate(list, null)).toBe('s')
    expect(pickTemplate(list, 'a')).toBe('s')
    // Si todas están vacías, se elige la primera: peor es no tener ninguna.
    expect(pickTemplate(list.slice(0, 2), null)).toBe('a')
  })
})

describe('10 y 11. avisos antes de publicar', () => {
  it('plantilla vacía', () => {
    const r = expressChecks({ ...BASE, template_id: 'a' }, { templateBlocks: [] })
    expect(r.warnings[0]).toMatch(/vacía/)
  })
  it('plantilla sin la sección de comparables', () => {
    const r = expressChecks({ ...BASE, template_id: 'a' }, { templateBlocks: [{ type: 'cover' }, { type: 'swot' }] })
    expect(r.warnings[0]).toMatch(/comparables/)
    expect(expressChecks({ ...BASE, template_id: 'a' }, { templateBlocks: [{ type: 'comparables_list' }] }).warnings).toEqual([])
  })
  it('falta el logo de la inmobiliaria', () => {
    expect(expressChecks(BASE, { orgHasLogo: false }).warnings[0]).toMatch(/logo/)
    expect(expressChecks(BASE, { orgHasLogo: true }).warnings).toEqual([])
    expect(expressChecks(BASE, { orgHasLogo: null }).warnings).toEqual([])
  })
})

describe('10 y 11. informe básico (plantilla sin bloques)', () => {
  it('muestra los comparables guardados y el nombre de la inmobiliaria', () => {
    render(<PublicAppraisalShell data={{
      appraisal: {
        property_address: 'Calle Falsa 123', neighborhood: 'Palermo', city: 'Buenos Aires',
        comparables: [{ id: 'c1', address: 'Comparable Uno al 1800', total_area: 37, price: 89999, usd_per_m2: 2432 }],
      },
      org: { name: 'Inmobiliaria de Prueba', logo_url: null, brand_color: '#123456' },
    } as any} />)
    expect(screen.getByText('Comparable Uno al 1800')).toBeInTheDocument()
    expect(screen.getAllByText('Inmobiliaria de Prueba').length).toBeGreaterThan(0)
    expect(screen.queryByText('Inmobiliaria')).toBeNull()
  })
})
