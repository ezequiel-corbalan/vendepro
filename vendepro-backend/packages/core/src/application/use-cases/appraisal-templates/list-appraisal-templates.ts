import type { AppraisalTemplateRepository } from '../../ports/repositories/appraisal-template-repository'
import type { AppraisalTemplateKind } from '../../../domain/entities/appraisal-template'
import type { AppraisalOperationType } from '../../../domain/value-objects/appraisal-rental-data'

export interface ListAppraisalTemplatesInput {
  orgId: string
  kind?: AppraisalTemplateKind
  /** Si viene, sólo las plantillas de esa operación (venta | alquiler). */
  operationType?: AppraisalOperationType
  onlyActive?: boolean
  agentId?: string
}

export class ListAppraisalTemplatesUseCase {
  constructor(private readonly repo: AppraisalTemplateRepository) {}

  async execute(input: ListAppraisalTemplatesInput) {
    const list = await this.repo.listVisibleTo(input.orgId, {
      kind: input.kind,
      operationType: input.operationType,
      onlyActive: input.onlyActive,
      agentId: input.agentId,
    })
    return list.map(t => t.toObject())
  }
}
