import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { wizardReducer, initialState } from '../use-wizard-form'
import { RentalComparables } from '../rental/RentalComparables'
import { emptyRentalComparable } from '../rental/rental-comparable-row'

vi.mock('@/lib/api', () => ({ apiFetch: vi.fn() }))

describe('wizard · operación', () => {
  it('arranca en venta y en dólares, como siempre', () => {
    expect(initialState.operation_type).toBe('venta')
    expect(initialState.currency).toBe('USD')
  })

  it('pasar a alquiler cambia a pesos y suelta plantilla y comparables', () => {
    const withData = { ...initialState, template_id: 't1', comparables: [emptyRentalComparable('USD')] }
    const next = wizardReducer(withData, { type: 'set_operation', operation: 'alquiler' })
    expect(next.operation_type).toBe('alquiler')
    expect(next.currency).toBe('ARS')
    expect(next.template_id).toBeNull()
    expect(next.comparables).toEqual([])
  })

  it('elegir la misma operación no borra nada', () => {
    const withData = { ...initialState, template_id: 't1' }
    expect(wizardReducer(withData, { type: 'set_operation', operation: 'venta' })).toBe(withData)
  })

  it('los datos de alquiler se acumulan', () => {
    let s = wizardReducer(initialState, { type: 'patch_rental', patch: { unit: '707' } })
    s = wizardReducer(s, { type: 'patch_rental', patch: { rooms: 2 } })
    expect(s.rental).toEqual({ unit: '707', rooms: 2 })
  })
})

const row = (price: number, covered: number, currency: 'ARS' | 'USD' = 'ARS') =>
  ({ ...emptyRentalComparable(currency), price, covered_area: covered })
const noop = () => {}
const base = {
  currency: 'ARS' as const, recommendedPrice: 950000, testPrice: 1050000, coveredArea: 43.5,
  onAdd: noop, onPatch: noop, onRemove: noop, onMove: noop,
}

describe('wizard · comparables de alquiler', () => {
  it('con 3 avisos muestra promedio, $/m² de la propiedad y diferencia', () => {
    render(<RentalComparables {...base} comparables={[row(999000, 40), row(1050000, 44), row(1100000, 48)]} />)
    expect(screen.getByText('$ 23.919 / m²')).toBeInTheDocument()
    expect(screen.getByText('$ 21.839 / m²')).toBeInTheDocument()
    expect(screen.getByText('9,5% por debajo del promedio')).toBeInTheDocument()
    expect(screen.getByText('$ 24.975 por m²')).toBeInTheDocument()
  })

  it('con 2 avisos avisa que falta uno y no inventa promedio', () => {
    render(<RentalComparables {...base} comparables={[row(999000, 40), row(1050000, 44)]} />)
    expect(screen.queryByText(/^Promedio de/)).toBeNull()
    expect(screen.queryByText('Recomendado contra el mercado')).toBeNull()
    expect(screen.getByText(/Falta 1\./)).toBeInTheDocument()
  })

  it('un aviso en dólares no entra en las cuentas en pesos', () => {
    render(<RentalComparables {...base} comparables={[row(999000, 40), row(1050000, 44), row(800, 48, 'USD')]} />)
    expect(screen.getByText('Otra moneda: no entra en las cuentas')).toBeInTheDocument()
    expect(screen.queryByText(/^Promedio de/)).toBeNull()
  })
})
