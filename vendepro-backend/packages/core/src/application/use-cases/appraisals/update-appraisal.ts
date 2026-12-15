import type { AppraisalRepository } from '../../ports/repositories/appraisal-repository'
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
