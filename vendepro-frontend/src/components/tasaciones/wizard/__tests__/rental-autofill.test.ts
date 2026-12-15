import { describe, it, expect, vi } from 'vitest'
import { wizardReducer, initialState } from '../use-wizard-form'
import { defaultsFromTemplate, fillFromFicha, fillFromProperty } from '../rental/use-rental-autofill'
import { parseListingUrls, rowFromListing } from '../rental/RentalListingIntake'

vi.mock('@/lib/api', () => ({ apiFetch: vi.fn(), getApiBase: () => '' }))

describe('autocompletado de alquiler', () => {
  const property = { rooms: 2, bathrooms: 2, covered_m2: 43.5, size_m2: 49.5, antiquity_years: 10, parking_spaces: 1, expenses: 180000, expenses_currency: 'ARS' }

  it('toma los datos de la propiedad del CRM', () => {
    const fill = fillFromProperty(property)
    expect(fill.property).toEqual({ covered_area: 43.5, total_area: 49.5 })
    expect(fill.rental).toMatchObject({ rooms: 2, bathrooms: 2, age_years: 10, parking: '1 cochera', expenses: 180000 })
  })

  it('las expensas en dólares no se toman como pesos', () => {
    expect(fillFromProperty({ ...property, expenses_currency: 'USD' }).rental?.expenses).toBeUndefined()
  })

  it('sólo completa lo vacío; una propiedad elegida pisa', () => {
    const state = { ...initialState, rental: { rooms: 3 }, contact_name: 'Ana' }
    const soft = wizardReducer(state, { type: 'autofill', fill: { ...fillFromProperty(property), contact_name: 'Otro' } })
    expect(soft.rental.rooms).toBe(3)
    expect(soft.rental.bathrooms).toBe(2)
    expect(soft.contact_name).toBe('Ana')
    const hard = wizardReducer(state, { type: 'autofill', fill: fillFromProperty(property), overwrite: true })
    expect(hard.rental.rooms).toBe(2)
  })

  it('la ficha suma los metros para el total', () => {
    const fill = fillFromFicha({ covered_area: 40, semi_area: 5, uncovered_area: 3, owner_name: 'Ana', age: 'a estrenar' })
    expect(fill.property?.total_area).toBe(48)
    expect(fill.rental?.age_years).toBeUndefined()
    expect(fill.contact_name).toBe('Ana')
  })

  it('los valores por defecto salen de la plantilla', () => {
    const blocks = [{
      id: 'c', type: 'rental_conditions', binding_mode: 'default-override', include_in_pdf: true, sort_order: 0,
      data: { main_fee: { label: 'Honorarios', pct: 5 }, defaults: { term_months: 24, adjustment_index: 'IPC' } },
    }] as any
    expect(defaultsFromTemplate(blocks)).toEqual({ term_months: 24, adjustment_index: 'IPC', fee_pct: 5 })
    expect(defaultsFromTemplate([])).toEqual({})
  })
})

describe('avisos en lote', () => {
  it('separa los links pegados y saca repetidos', () => {
    expect(parseListingUrls('https://a.com/1\nhttps://b.com/2, https://a.com/1 texto')).toEqual(['https://a.com/1', 'https://b.com/2'])
  })

  it('sin moneda reconocida el precio queda vacío', () => {
    const base = { address: 'X', price: 999000, covered_area: 40 } as any
    expect(rowFromListing({ ...base, currency: null }, 'ARS').price).toBeNull()
    expect(rowFromListing({ ...base, currency: 'ARS' }, 'ARS', 'https://a.com/1')).toMatchObject({ price: 999000, currency: 'ARS', zonaprop_url: 'https://a.com/1' })
  })
})
