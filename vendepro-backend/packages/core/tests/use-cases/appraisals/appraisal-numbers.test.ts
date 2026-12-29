import { describe, it, expect, vi } from 'vitest'
import { CreateAppraisalUseCase } from '../../../src/application/use-cases/appraisals/create-appraisal'
import { UpdateAppraisalUseCase } from '../../../src/application/use-cases/appraisals/update-appraisal'
import { AddAppraisalComparableUseCase } from '../../../src/application/use-cases/appraisals/add-appraisal-comparable'

const repo = () => ({
  save: vi.fn().mockResolvedValue(undefined),
  update: vi.fn().mockResolvedValue(undefined),
  addComparable: vi.fn().mockResolvedValue(undefined),
  findById: vi.fn().mockResolvedValue({ operation_type: 'venta', covered_area: 60, semi_area: 4, total_area: 70 }),
})
const idGen = { generate: () => 'id-1' }
const BASE = { org_id: 'o', agent_id: 'a', property_address: 'Calle 1', neighborhood: 'Palermo' }

describe('números de una tasación (backend)', () => {
  it('guarda los datos base', async () => {
    const r = repo()
    await new CreateAppraisalUseCase(r as any, idGen).execute({ ...BASE, covered_area: 60, total_area: 70, semi_area: 4, suggested_price: 150000 })
    expect(r.save).toHaveBeenCalled()
  })

  it.each([
    ['covered_area', -60], ['total_area', -1], ['semi_area', -4],
    ['suggested_price', -150000], ['test_price', -1], ['expected_close_price', -1], ['usd_per_m2', -2326],
  ])('rechaza %s negativo al crear', async (field, value) => {
    const r = repo()
    await expect(new CreateAppraisalUseCase(r as any, idGen).execute({ ...BASE, [field]: value } as any))
      .rejects.toThrow(/negativ/)
    expect(r.save).not.toHaveBeenCalled()
  })

  it('rechaza cubierta + semicubierta mayor que el total', async () => {
    const r = repo()
    await expect(new CreateAppraisalUseCase(r as any, idGen).execute({ ...BASE, covered_area: 60, semi_area: 4, total_area: 50 }))
      .rejects.toThrow(/supera el total/)
    expect(r.save).not.toHaveBeenCalled()
  })

  it('sin total cargado no hay con qué comparar', async () => {
    const r = repo()
    await new CreateAppraisalUseCase(r as any, idGen).execute({ ...BASE, covered_area: 60, semi_area: 4 })
    expect(r.save).toHaveBeenCalled()
  })

  it('al editar rechaza negativos y metros que no cierran con lo guardado', async () => {
    const r = repo()
    const uc = new UpdateAppraisalUseCase(r as any)
    await expect(uc.execute('id', 'o', { suggested_price: -5 })).rejects.toThrow(/negativ/)
    // Guardado: cubierta 60 + semi 4. Bajar el total a 50 no cierra.
    await expect(uc.execute('id', 'o', { total_area: 50 })).rejects.toThrow(/supera el total/)
    expect(r.update).not.toHaveBeenCalled()
  })

  it('al editar otra cosa no revisa los metros ya guardados', async () => {
    const r = repo()
    r.findById.mockResolvedValue({ operation_type: 'venta', covered_area: 60, semi_area: 4, total_area: 50 })
    await new UpdateAppraisalUseCase(r as any).execute('id', 'o', { strengths: 'Luminoso' })
    expect(r.update).toHaveBeenCalled()
  })

  it('rechaza un comparable con precio negativo', async () => {
    const r = repo()
    await expect(new AddAppraisalComparableUseCase(r as any, idGen).execute({ appraisal_id: 'id', price: -100 }))
      .rejects.toThrow(/negativ/)
    expect(r.addComparable).not.toHaveBeenCalled()
  })
})
