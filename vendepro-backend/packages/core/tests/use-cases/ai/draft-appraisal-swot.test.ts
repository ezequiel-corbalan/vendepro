import { describe, it, expect, vi } from 'vitest'
import { DraftAppraisalSwotUseCase } from '../../../src/application/use-cases/ai/draft-appraisal-swot'

const empty = { strengths: [], weaknesses: [], opportunities: [], threats: [] }
const writer = (r: object) => ({ draftAppraisalSwot: vi.fn().mockResolvedValue({ ...empty, ...r }) })
const notes = 'Luminoso, cocina reciclada, sin cochera'

describe('DraftAppraisalSwotUseCase', () => {
  it('sin notas no llama a la IA', async () => {
    const w = writer({})
    await expect(new DraftAppraisalSwotUseCase(w).execute({ notes: ' lindo ' })).rejects.toMatchObject({ statusCode: 400 })
    expect(w.draftAppraisalSwot).not.toHaveBeenCalled()
  })
  it('descarta huecos y viñetas, y corta en 4 ítems', async () => {
    const w = writer({ strengths: ['- Muy luminoso', '[a completar]', 'Sin datos', 'Dos', 'Tres', 'Cuatro', 'Cinco'], weaknesses: ['Sin cochera'] })
    const r = await new DraftAppraisalSwotUseCase(w).execute({ notes })
    expect(r.strengths).toEqual(['Muy luminoso', 'Dos', 'Tres', 'Cuatro'])
    expect(r.weaknesses).toEqual(['Sin cochera'])
  })
  it('todo vacío es un error, no un FODA en blanco', async () => {
    await expect(new DraftAppraisalSwotUseCase(writer({})).execute({ notes })).rejects.toMatchObject({ statusCode: 502 })
  })
  it('descarta lo que afirma del mercado o la zona sin que las notas lo digan', async () => {
    const w = writer({
      strengths: ['Muy luminoso', 'Ubicación en Palermo con buena demanda', 'Zona muy buscada por familias'],
      opportunities: ['Barrio en crecimiento que se valoriza'],
      threats: ['Mucha oferta similar en la zona'],
    })
    const r = await new DraftAppraisalSwotUseCase(w).execute({ notes, property: { neighborhood: 'Palermo' } })
    expect(r.strengths).toEqual(['Muy luminoso'])
    expect(r.opportunities).toEqual([])
    expect(r.threats).toEqual([])
  })
  it('si las notas hablan de la demanda o de la oferta, se puede decir', async () => {
    const w = writer({ strengths: ['Zona con mucha demanda de alquiler'], threats: ['Mucha oferta similar en la zona'] })
    const r = await new DraftAppraisalSwotUseCase(w).execute({ notes: 'Mucha demanda en la zona, pero hay bastante oferta parecida' })
    expect(r.strengths).toEqual(['Zona con mucha demanda de alquiler'])
    expect(r.threats).toEqual(['Mucha oferta similar en la zona'])
  })
})
