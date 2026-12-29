import type { AppraisalRepository } from '../../ports/repositories/appraisal-repository'
import { assertAppraisalNumbers, assertSurfacesFit } from '../../../domain/rules/appraisal-numbers'
import { isCurrency, sanitizeRentalData } from '../../../domain/value-objects/appraisal-rental-data'

export interface UpdateAppraisalInput {
  [key: string]: unknown
  block_overrides_json?: Record<string, Record<string, unknown>> | null
}

export class UpdateAppraisalUseCase {
  constructor(private readonly repo: AppraisalRepository) {}

  async execute(id: string, orgId: string, input: UpdateAppraisalInput): Promise<void> {
    const existing = await this.repo.findById(id, orgId)
    if (!existing) {
      const err = new Error('Appraisal not found')
      ;(err as any).statusCode = 404
      throw err
    }
    assertAppraisalNumbers(input)
    // La coherencia se revisa sólo si este cambio toca los metros: una tasación
    // vieja con metros raros se puede seguir editando en lo demás.
    if (['covered_area', 'semi_area', 'total_area'].some((k) => k in input)) {
      const e = existing as any
      assertSurfacesFit({
        covered_area: 'covered_area' in input ? input.covered_area : e.covered_area,
        semi_area: 'semi_area' in input ? input.semi_area : e.semi_area,
        total_area: 'total_area' in input ? input.total_area : e.total_area,
      })
    }
    const patch: Record<string, unknown> = { ...input }
    if (input.block_overrides_json !== undefined) {
      patch.block_overrides_json = JSON.stringify(input.block_overrides_json ?? null)
    }
    const isRental = (existing as any).operation_type === 'alquiler'
    // La operación se elige al crear y no cambia: define plantilla y campos.
    delete patch.operation_type
    if ('currency' in patch && !isCurrency(patch.currency)) delete patch.currency
    if ('rental' in patch) {
      // Se guarda el objeto completo, saneado. En venta no existe.
      patch.rental = isRental ? sanitizeRentalData(patch.rental) : null
    }
    if (isRental) {
      // En alquiler no hay precio de cierre ni se guardan pesos como USD/m².
      if ('expected_close_price' in patch) patch.expected_close_price = null
      if ('usd_per_m2' in patch) patch.usd_per_m2 = null
    }
    await this.repo.update(id, orgId, patch)
  }
}
