import type { CrmComparableRepository } from '../../ports/repositories/crm-comparable-repository'
import {
  approximateAddress, rankCrmComparables,
  type CrmComparableOperation, type CrmComparableTarget, type RankedCrmComparable,
} from '../../../domain/rules/crm-comparables'

export interface SuggestCrmComparablesInput extends CrmComparableTarget {
  orgId: string
  operation: CrmComparableOperation
}

/** Comparables parecidos que la inmobiliaria ya tiene cargados. */
export class SuggestCrmComparablesUseCase {
  constructor(private readonly repo: CrmComparableRepository) {}

  async execute({ orgId, operation, ...target }: SuggestCrmComparablesInput): Promise<RankedCrmComparable[]> {
    return rankCrmComparables(await this.repo.findCandidates(orgId, operation), target)
  }
}

export interface CrmPropertyComparable extends Omit<RankedCrmComparable, 'score' | 'same_neighborhood'> {
  operation: CrmComparableOperation
  sold: boolean
}

/** Una propiedad del CRM como comparable, a partir de su id. */
export class GetCrmComparableUseCase {
  constructor(private readonly repo: CrmComparableRepository) {}

  async execute(orgId: string, propertyId: string): Promise<CrmPropertyComparable | null> {
    const found = await this.repo.findProperty(orgId, propertyId)
    return found ? { ...found, public_address: approximateAddress(found.address) } : null
  }
}
