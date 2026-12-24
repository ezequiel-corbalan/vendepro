import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PropertyResponsablesCard from '../PropertyResponsablesCard'

const apiFetch = vi.fn()
vi.mock('@/lib/api', () => ({ apiFetch: (...args: any[]) => apiFetch(...args) }))
const toast = vi.fn()
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast }) }))

const USERS = [
  { id: 'u-rocio', full_name: 'Rocio Corbalan' },
  { id: 'u-dani', full_name: 'Dani Lopez' },
]
const SHEET = 'property_id\tresponsable\n501\tRocio\n503\tDanila'

function respond(data: any, ok = true) {
  return Promise.resolve({ ok, json: () => Promise.resolve(data) })
}
const RESULT = {
  ok: true, assigned: 1, unmatched: [{ name: 'Danila', properties: 1 }], without_responsable: 0,
  properties_updated: 1, properties_pending: 0, leads_reassigned: 2,
}

beforeEach(() => { vi.clearAllMocks() })

function pegar(texto: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: texto } })
}

describe('PropertyResponsablesCard', () => {
  it('muestra cuántas propiedades ya tienen responsable cargado', () => {
    render(<PropertyResponsablesCard configJson={JSON.stringify({ property_agent_map: { a: '1', b: '2' } })} users={USERS} />)
    expect(screen.getByText(/Hay 2 propiedades con responsable cargado/)).toBeTruthy()
  })

  it('no deja cargar sin planilla', () => {
    render(<PropertyResponsablesCard configJson={null} users={USERS} />)
    expect((screen.getByRole('button', { name: /Cargar responsables/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('carga la planilla, muestra el resumen y deja resolver un nombre no reconocido', async () => {
    apiFetch.mockImplementation(() => respond(RESULT))
    const onImported = vi.fn()
    render(<PropertyResponsablesCard configJson={null} users={USERS} onImported={onImported} />)

    pegar(SHEET)
    fireEvent.click(screen.getByRole('button', { name: /Cargar responsables/ }))

    await screen.findByText(/2 leads en “Nuevo” pasaron al responsable/)
    expect(apiFetch).toHaveBeenCalledWith('crm', '/integrations/kiteprop/property-responsables', expect.objectContaining({ method: 'PUT' }))
    expect(JSON.parse(apiFetch.mock.calls[0][2].body)).toEqual({ text: SHEET, name_map: {} })
    expect(onImported).toHaveBeenCalled()

    // Nombre no reconocido → se elige el usuario y viaja en la próxima carga.
    fireEvent.change(screen.getByLabelText('Usuario para Danila'), { target: { value: 'u-dani' } })
    fireEvent.click(screen.getByRole('button', { name: /Cargar responsables/ }))
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2))
    expect(JSON.parse(apiFetch.mock.calls[1][2].body).name_map).toEqual({ Danila: 'u-dani' })
  })

  it('muestra el error del servidor y no avisa éxito', async () => {
    apiFetch.mockImplementation(() => respond({ ok: false, error: 'No encontré las columnas "property_id" y "responsable" en la primera fila' }, false))
    render(<PropertyResponsablesCard configJson={null} users={USERS} />)

    pegar('cualquier cosa')
    fireEvent.click(screen.getByRole('button', { name: /Cargar responsables/ }))

    await screen.findByText(/No encontré las columnas/)
    expect(toast).not.toHaveBeenCalled()
  })
})
