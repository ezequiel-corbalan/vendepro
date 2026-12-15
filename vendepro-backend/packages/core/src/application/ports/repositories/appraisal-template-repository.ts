import type { AppraisalTemplate, AppraisalTemplateKind } from '../../../domain/entities/appraisal-template'
import type { AppraisalOperationType } from '../../../domain/value-objects/appraisal-rental-data'

export interface AppraisalTemplateRepository {
  findById(id: string): Promise<AppraisalTemplate | null>
  listVisibleTo(orgId: string, filters?: { kind?: AppraisalTemplateKind; operationType?: AppraisalOperationType; onlyActive?: boolean; agentId?: string }): Promise<AppraisalTemplate[]>
  save(template: AppraisalTemplate): Promise<void>
  countUsingTemplate(templateId: string): Promise<number>
}
