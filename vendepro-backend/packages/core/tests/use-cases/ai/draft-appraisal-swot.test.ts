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
})
