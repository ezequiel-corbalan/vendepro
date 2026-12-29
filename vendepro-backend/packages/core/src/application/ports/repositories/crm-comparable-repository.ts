import type { CrmComparableCandidate, CrmComparableOperation } from '../../../domain/rules/crm-comparables'

export interface CrmComparableRepository {
  /**
   * Venta: cierres reales y propiedades vendidas. Alquiler: propiedades en
   * alquiler publicadas, reservadas o ya alquiladas.
   */
  findCandidates(orgId: string, operation: CrmComparableOperation): Promise<CrmComparableCandidate[]>
  /** Una propiedad del CRM puntual (el asesor pegó su link). Venta o alquiler, en cualquier etapa. */
  findProperty(orgId: string, propertyId: string): Promise<(CrmComparableCandidate & { operation: CrmComparableOperation; sold: boolean }) | null>
}
