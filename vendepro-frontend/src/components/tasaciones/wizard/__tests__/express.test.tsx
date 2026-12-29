import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { comparableUsdPerM2, patchWithUsdPerM2, summarizeSaleMarket } from '@/lib/sale-appraisal-math'
import { suggestRecommendedPrice } from '@/lib/rental-appraisal-texts'
import { crmPropertyIdFromUrl, rowFromCrm, type CrmComparable } from '../../shared/crm-comparables'
import { ListingIntake, emptyListingRow, rowFromListing } from '../../shared/ListingIntake'
import { CrmSuggestions } from '../../shared/CrmSuggestions'
import { mapPropertyToComparable } from '../../shared/PropertiesPickerModal'
import { expressChecks } from '../express/express-checks'
import { mergeDraft } from '../express/SwotDraft'
import { pickTemplate, withoutReplacedSystem } from '../express/TemplateSelect'
import { initialState } from '../use-wizard-form'
import { ComparablesListBlock } from '../../renderer/blocks/ComparablesListBlock'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch, getApiBase: () => '' }))
const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as any
beforeEach(() => { apiFetch.mockReset() })

const weights = { covered: 1, semi: 0.5, uncovered: 0.25 }
const crm = (o: Partial<CrmComparable> = {}): CrmComparable => ({
  id: 'p1', source: 'propiedad', address: 'Calle Uno 1234 5° A', public_address: 'Calle Uno al 1200', neighborhood: 'Barrio Uno',
  property_type: 'departamento', covered_area: 50, total_area: 58, rooms: 3, bathrooms: null, parking: null, age: null,
  currency: 'USD', price: 130000, closing_price_usd: 120000, closed_at: '2026-09-10', image_url: null, ...o,
})

describe('cuentas de venta', () => {
  it('en una venta manda el cierre y la superficie es la ponderada', () => {
    expect(comparableUsdPerM2({ kind: 'venta', price: 130000, closing_price_usd: 120000, covered_area: 50, total_area: 58 }, weights)).toBe(2308)
  })
  it('sin m² cubiertos usa los totales, no los cuenta como descubiertos', () => {
    expect(comparableUsdPerM2({ price: 100000, total_area: 50 }, weights)).toBe(2000)
  })
  it('mediana × superficie, y sin comparables no hay valor', () => {
    const m = summarizeSaleMarket([{ usd_per_m2: 2000 }, { usd_per_m2: 2600 }, { usd_per_m2: 2200 }], 60)
    expect(m).toEqual({ count: 3, median: 2200, min: 2000, max: 2600, baseValue: 132000 })
    expect(summarizeSaleMarket([], 60).baseValue).toBeNull()
  })
  it('recalcula el USD/m² al cambiar el precio, salvo que lo haya escrito el asesor', () => {
    const c = { price: 100000, total_area: 50, usd_per_m2: 2000 }
    expect(patchWithUsdPerM2(c, { price: 110000 })).toEqual({ price: 110000, usd_per_m2: 2200 })
    expect(patchWithUsdPerM2({ ...c, usd_per_m2: 1900 }, { price: 110000 })).toEqual({ price: 110000 })
  })
  it('alquiler: recomienda según el valor por m²', () => {
    expect(suggestRecommendedPrice(23919, 43.5, 'ARS')).toBe(1040000)
    expect(suggestRecommendedPrice(null, 43.5, 'ARS')).toBeNull()
  })
})

describe('comparables del CRM', () => {
  it('con precio de cierre es un cierre real y publica la dirección aproximada', () => {
    expect(rowFromCrm(crm(), 'venta')).toMatchObject({
      kind: 'venta', address: 'Calle Uno al 1200', price: 130000, closing_price_usd: 120000, closed_at: '2026-09-10',
      source_sold_property_id: null, crm_ref: 'propiedad:p1',
    })
  })
  it('vendida sin precio de cierre entra como publicación: no se inventa', () => {
    expect(rowFromCrm(crm({ closing_price_usd: null }), 'venta')).toMatchObject({ kind: 'publicacion', price: 130000, closing_price_usd: null, closed_at: null })
  })
  it('el selector de propiedades usa el precio y la fecha de venta', () => {
    const p = { id: 'p', address: 'X', asking_price: 200000, currency: 'USD', commercial_stage: 'vendida', updated_at: '2026-12-01' }
    expect(mapPropertyToComparable({ ...p, sold_price: 185000, sold_date: '2026-09-10' })).toMatchObject({ kind: 'venta', price: 200000, closing_price_usd: 185000, closed_at: '2026-09-10' })
    expect(mapPropertyToComparable(p)).toMatchObject({ kind: 'publicacion', price: 200000, closing_price_usd: null, closed_at: null })
  })
  it('reconoce sólo los links de este CRM', () => {
    expect(crmPropertyIdFromUrl('https://crm.test/propiedades/abc123?tab=1', 'crm.test')).toBe('abc123')
    expect(crmPropertyIdFromUrl('https://otro.test/propiedades/abc123', 'crm.test')).toBeNull()
    expect(crmPropertyIdFromUrl('https://crm.test/propiedades/nueva', 'crm.test')).toBeNull()
  })
  it('tildar una sugerida la suma y destildarla la saca', async () => {
    apiFetch.mockResolvedValue(json([crm()]))
    const onAdd = vi.fn(); const onRemove = vi.fn()
    const query = { operation: 'venta' as const, neighborhood: 'Barrio Uno' }
    const { rerender } = render(<CrmSuggestions query={query} selected={[]} onAdd={onAdd} onRemove={onRemove} />)
    fireEvent.click(await screen.findByRole('checkbox', {}, { timeout: 2000 }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ crm_ref: 'propiedad:p1' }))
    rerender(<CrmSuggestions query={query} selected={['propiedad:p1']} onAdd={onAdd} onRemove={onRemove} />)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(onRemove).toHaveBeenCalledWith('propiedad:p1')
  })
})

it('el informe muestra el día de cierre que se cargó, no el anterior', () => {
  render(<ComparablesListBlock data={{ comparables: [{ ...rowFromCrm(crm(), 'venta'), id: 'c', appraisal_id: 'a', sort_order: 0 }] }} />)
  expect(screen.getByText(/10\/09\/2026/)).toBeInTheDocument()
})

describe('links juntos', () => {
  it('venta: precio en dólares y USD/m² sin tomar el que leyó la IA', () => {
    const d = { address: 'X', price: 99000, total_area: 40, usd_per_m2: 9999 } as any
    expect(rowFromListing(d, 'USD', null, 'venta')).toMatchObject({ price: 99000, currency: 'USD', usd_per_m2: null })
  })
  it('mezcla portal y CRM; el link interno no queda guardado', async () => {
    apiFetch.mockImplementation(async (_api: string, path: string) =>
      path.startsWith('/appraisals') ? json({ ...crm(), operation: 'venta' }) : json({ fields: { address: 'Aviso', price: 99000 } }))
    const onAdd = vi.fn()
    render(<ListingIntake operation="venta" currency="USD" onAdd={onAdd} />)
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: `https://www.zonaprop.com.ar/a.html\n${window.location.origin}/propiedades/p1` },
    })
    fireEvent.click(screen.getByText('Leer 2 links'))
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(2))
    expect(onAdd.mock.calls[0][0]).toMatchObject({ address: 'Aviso', zonaprop_url: 'https://www.zonaprop.com.ar/a.html' })
    expect(onAdd.mock.calls[1][0]).toMatchObject({ kind: 'venta', zonaprop_url: null })
  })
})

describe('pantalla exprés', () => {
  const ready = {
    ...initialState, property: { address: 'X', covered_area: 50 },
    details: { suggested_price: 1, test_price: 1, expected_close_price: 1, strengths: 'a', weaknesses: 'b', opportunities: 'c', threats: 'd' },
    comparables: [{ ...emptyListingRow('USD'), address: 'Y', price: 1 }],
  }
  it('completa: no falta nada', () => expect(expressChecks(ready)).toEqual({ blocking: [], advice: [], invalid: [], warnings: [] }))
  it('un comparable sin precio frena la publicación', () => {
    const r = expressChecks({ ...ready, comparables: [...ready.comparables, emptyListingRow('USD')] })
    expect(r.blocking).toEqual(['precio o dirección en un comparable'])
  })
  it('el FODA nuevo no pisa lo que corrigió el asesor', () => {
    const r = mergeDraft({ strengths: 'mío', weaknesses: 'viejo' }, { strengths: 'a', weaknesses: 'b', threats: 'c' }, { weaknesses: 'viejo' })
    expect(r).toEqual({ patch: { weaknesses: 'b', threats: 'c' }, kept: 1 })
  })
  it('plantilla: la última usada, la propia, la del sistema', () => {
    const list = [{ id: 's', is_system: true }, { id: 'o' }]
    expect(pickTemplate(list, 's')).toBe('s')
    expect(pickTemplate(list, 'borrada')).toBe('o')
    expect(pickTemplate([], null)).toBeNull()
  })

  it('la copia de la inmobiliaria reemplaza en la lista a la plantilla de sistema de la que salió', () => {
    const all = [
      { id: 'sys-completa', is_system: true }, { id: 'sys-directa', is_system: true },
      { id: 'org-completa', is_system: false, parent_template_id: 'sys-completa' },
    ]
    expect(withoutReplacedSystem(all).map((t) => t.id)).toEqual(['sys-directa', 'org-completa'])
  })
})
