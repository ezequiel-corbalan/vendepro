// El formulario "Nueva tasación" entero, siguiendo los pasos con los que se
// encontraron los errores. Datos base: cubierta 60, total 70, semicubierta 4,
// precio USD 150.000 y 4 vendidas del CRM tildadas.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { WizardShell } from '../WizardShell'

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }))
vi.mock('@/lib/api', () => ({ apiFetch, getApiBase: () => '' }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: vi.fn() }) }))
vi.mock('@/components/landings/ImageUpload', () => ({ default: () => null }))

const TEMPLATES = [
  { id: 'tv', name: 'Venta de prueba', operation_type: 'venta', is_system: true, blocks: [{ id: 'b1', type: 'comparables_list', data: {} }] },
  { id: 'ta', name: 'Alquiler de prueba', operation_type: 'alquiler', is_system: true, blocks: [{ id: 'b2', type: 'rental_value', data: {} }] },
]
const sold = (n: number) => ({
  id: `s${n}`, source: 'cierre', address: `Vendida ${n}`, public_address: `Vendida ${n}`, neighborhood: 'Barrio de Prueba',
  property_type: 'departamento', covered_area: 60, total_area: 65, rooms: 3, bathrooms: 1, parking: null, age: null,
  currency: 'USD', price: 150000 + n * 1000, closing_price_usd: 140000 + n * 1000, closed_at: '2026-10-01', image_url: null,
})
const json = (body: unknown) => ({ ok: true, json: async () => body }) as any

beforeEach(() => {
  apiFetch.mockReset()
  apiFetch.mockImplementation(async (_api: string, path: string) => {
    if (path.startsWith('/appraisal-templates/')) return json(TEMPLATES.find((t) => path.endsWith(t.id)))
    if (path.startsWith('/appraisal-templates')) return json(TEMPLATES)
    if (path.startsWith('/org-settings')) return json({ name: 'Inmobiliaria de Prueba', logo_url: 'https://x.test/logo.png' })
    if (path.startsWith('/appraisals/crm-comparables')) return json(path.includes('operation=venta') ? [1, 2, 3, 4].map(sold) : [])
    return json([])
  })
})

const field = (label: string | RegExp) => screen.getByLabelText(label) as HTMLInputElement
const type = (label: string | RegExp, value: string) => fireEvent.change(field(label), { target: { value } })
const publish = () => screen.getByRole('button', { name: 'Publicar' }) as HTMLButtonElement

async function loadBase() {
  render(<WizardShell />)
  await waitFor(() => expect(screen.getByText('Venta de prueba')).toBeInTheDocument())
  type(/^Dirección/, 'Calle Falsa 123')
  type('Barrio', 'Barrio de Prueba')
  type('Sup. cubierta (m²)', '60')
  type('Sup. total (m²)', '70')
  type('Sup. semicubierta (m²)', '4')
  type('Precio sugerido (USD)', '150000')
  await waitFor(() => expect(screen.getByLabelText('Sumar Vendida 1')).toBeInTheDocument(), { timeout: 3000 })
  for (const n of [1, 2, 3, 4]) fireEvent.click(screen.getByLabelText(`Sumar Vendida ${n}`))
  await waitFor(() => expect(field('USD/m²').value).toBe('2326'))
}

describe('Nueva tasación · datos base', () => {
  it('no romper: 64,5 m² ponderados, USD/m² 2.326 y se puede publicar', async () => {
    await loadBase()
    expect(screen.getByText('64.5 m²')).toBeInTheDocument()
    expect(publish().disabled).toBe(false)
    // Los datos siguen al pasar a "Paso a paso".
    fireEvent.click(screen.getByRole('tab', { name: 'Paso a paso' }))
    fireEvent.click(screen.getByTitle('Ir a: Propiedad'))
    expect(field('Sup. cubierta (m²)').value).toBe('60')
    expect(field(/^Dirección/).value).toBe('Calle Falsa 123')
  })

  it('1. negativos: error junto al campo, sin ponderada, USD/m² vacío y sin publicar', async () => {
    await loadBase()
    type('Sup. cubierta (m²)', '-60')
    type('Sup. total (m²)', '50')
    type('Precio sugerido (USD)', '-150000')
    expect(screen.getAllByText('No puede ser negativo.')).toHaveLength(2)
    expect(screen.queryByText(/-30/)).toBeNull()
    expect(screen.queryByText(/Los datos están completos/)).toBeNull()
    expect(screen.getByText(/Para guardar corregí: los metros de la propiedad, los precios/)).toBeInTheDocument()
    expect(publish().disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Guardar borrador' }) as HTMLButtonElement).disabled).toBe(true)
    // 5. El USD/m² no se queda con el valor viejo.
    await waitFor(() => expect(field('USD/m²').value).toBe(''))
  })

  it('2. cubierta + semicubierta mayor que el total: avisa y no publica', async () => {
    await loadBase()
    type('Sup. total (m²)', '50')
    expect(screen.getByText(/suman 64 m²: el total no puede ser menor/)).toBeInTheDocument()
    expect(screen.queryByText('63 m²')).toBeNull()
    expect(publish().disabled).toBe(true)
    type('Sup. total (m²)', '70')
    expect(publish().disabled).toBe(false)
  })

  it('1 y 2 en "Paso a paso": tampoco deja guardar ni publicar', async () => {
    await loadBase()
    type('Sup. total (m²)', '50')
    fireEvent.click(screen.getByRole('tab', { name: 'Paso a paso' }))
    fireEvent.click(screen.getByTitle('Ir a: Revisar'))
    expect(screen.getByText(/Para guardar corregí: los metros de la propiedad/)).toBeInTheDocument()
    expect(publish().disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Guardar borrador' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('3 y 4. pasar a alquiler y volver: alquiler arranca vacío y venta recupera lo suyo', async () => {
    await loadBase()
    fireEvent.click(screen.getByRole('tab', { name: 'Alquiler' }))
    await waitFor(() => expect(field('Valor recomendado ($)')).toBeInTheDocument())
    expect(field('Valor recomendado ($)').value).toBe('')
    expect(screen.queryByText(/150\.000 por cada mes sin inquilino/)).toBeNull()
    expect(screen.getByText(/Para publicar falta:.*el valor recomendado/)).toBeInTheDocument()
    expect(publish().disabled).toBe(true)

    fireEvent.click(screen.getByRole('tab', { name: 'Venta' }))
    await waitFor(() => expect(field('Precio sugerido (USD)').value).toBe('150000'))
    await waitFor(() => expect(screen.getByLabelText('Sumar Vendida 1')).toBeInTheDocument(), { timeout: 3000 })
    for (const n of [1, 2, 3, 4]) expect(screen.getByLabelText(`Sumar Vendida ${n}`)).toBeChecked()
    expect(field('USD/m²').value).toBe('2326')
    await waitFor(() => expect(publish().disabled).toBe(false))
  })

  it('5. el USD/m² sigue a los metros, y el que escribe el asesor no se pisa', async () => {
    await loadBase()
    type('Sup. total (m²)', '80')  // ponderada 60 + 3 + 4 = 67 → 150.000 / 67
    await waitFor(() => expect(field('USD/m²').value).toBe('2239'))
    type('USD/m²', '2500')
    type('Precio sugerido (USD)', '160000')
    type('Sup. total (m²)', '70')
    expect(field('USD/m²').value).toBe('2500')
    type('USD/m²', '')  // lo borra: vuelve la cuenta (160.000 / 64,5)
    await waitFor(() => expect(field('USD/m²').value).toBe('2481'))
  })
})
