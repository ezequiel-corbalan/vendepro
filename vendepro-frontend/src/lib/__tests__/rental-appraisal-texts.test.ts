import { describe, it, expect } from 'vitest'
import {
  autoComparablesReading, autoComparablesSource, autoContactName, autoWhyPoints, suggestTestPrice, type RentalTextInput,
} from '../rental-appraisal-texts'

const aviso = (price: number, covered_area: number, extra: object = {}) =>
  ({ price, covered_area, currency: 'ARS' as const, bathrooms: 1, zonaprop_url: 'https://www.zonaprop.com.ar/x', ...extra })
const input = (patch: Partial<RentalTextInput> = {}): RentalTextInput => ({
  currency: 'ARS', property_address: 'Calle Falsa 1234', property_type: 'departamento', covered_area: 43.5,
  strengths: 'Categoría del edificio\nZona\nDos baños', weaknesses: 'Compite con 3 ambientes',
  suggested: 950000, test: 1050000, trial_days: 10, bathrooms: 2, date: '2026-12-15',
  comparables: [aviso(999000, 40), aviso(1050000, 44), aviso(1100000, 48)],
  neighborhood: { name: 'Villa Urquiza', within_30: 16, total: 18 },
  ...patch,
})

describe('textos automáticos del informe de alquiler', () => {
  it('arma los tres motivos con los datos cargados', () => {
    expect(autoWhyPoints(input())).toEqual([
      { title: 'Los comparables', body: 'Hay 3 departamentos similares en publicación, entre $ 999.000 y $ 1.100.000.' },
      { title: 'Tu propiedad', body: 'Suma por categoría del edificio, zona y dos baños. A tener en cuenta: compite con 3 ambientes.' },
      { title: 'Nuestra experiencia en el barrio', body: '16 de 18 reservas en Villa Urquiza se hicieron en 30 días o menos.' },
    ])
  })

  it('si falta un dato, ese motivo no sale', () => {
    const points = autoWhyPoints(input({ comparables: [], strengths: null, weaknesses: ' ', neighborhood: null }))
    expect(points).toEqual([])
  })

  it('respeta siglas y nombres propios', () => {
    const body = autoWhyPoints(input({ strengths: 'SUM y pileta\nVilla Urquiza', weaknesses: null }))[1].body
    expect(body).toBe('Suma por SUM y pileta y Villa Urquiza.')
  })

  it('la lectura compara baños y cuenta el plan de precio', () => {
    expect(autoComparablesReading(input())).toBe(
      'Los tres avisos tienen un solo baño; tu propiedad tiene dos. Sugerimos probar en $ 1.050.000, en línea con la zona, y pasar a $ 950.000 si no hay reserva en 10 días.',
    )
  })

  it('no compara baños si algún aviso no los informa', () => {
    const text = autoComparablesReading(input({ comparables: [aviso(999000, 40), aviso(1050000, 44), aviso(1100000, 48, { bathrooms: null })] }))
    expect(text).not.toContain('baño')
  })

  it('con menos de 3 avisos en la misma moneda no hay lectura', () => {
    expect(autoComparablesReading(input({ comparables: [aviso(999000, 40), aviso(1050000, 44), aviso(800, 48, { currency: 'USD' })] }))).toBeNull()
  })

  it('la fuente sale de los links y la fecha', () => {
    expect(autoComparablesSource(input())).toBe('Zonaprop, diciembre de 2026')
    expect(autoComparablesSource(input({ comparables: [aviso(1, 1, { zonaprop_url: null })] }))).toBeNull()
  })

  it('destinatario y valor de prueba sugeridos', () => {
    expect(autoContactName('Calle Falsa 1234, CABA')).toBe('Propietarios de Calle Falsa 1234')
    expect(autoContactName('')).toBeNull()
    expect(suggestTestPrice(1049666.67, 'ARS')).toBe(1050000)
    expect(suggestTestPrice(null, 'ARS')).toBeNull()
  })
})
