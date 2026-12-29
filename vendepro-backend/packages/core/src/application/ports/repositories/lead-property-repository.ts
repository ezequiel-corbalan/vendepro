import type { LeadProperty } from '../../../domain/entities/lead-property'

/** Fila para la vista "Interesados" de una propiedad: relación + datos del lead. */
export interface InterestedLeadRow {
  id: string
  lead_id: string
  property_id: string
  status: string
  notes: string | null
  feedback: string | null
  created_at: string
  updated_at: string
  lead_full_name: string
  lead_stage: string
  lead_pipeline: string
  lead_phone: string | null
  lead_assigned_to: string | null
  lead_assigned_name: string | null
}

/** Fila para la sección "Propiedades de interés" de un lead: relación + datos de la propiedad. */
export interface LeadPropertyWithProperty {
  id: string
  lead_id: string
  property_id: string
  status: string
  notes: string | null
  feedback: string | null
  created_at: string
  updated_at: string
  property_address: string
  property_neighborhood: string
  property_cover_photo: string | null
  property_asking_price: number | null
  property_currency: string | null
  property_source: string
  /** Link del aviso de la propiedad (para el mensaje de WhatsApp). */
  property_listing_url: string | null
}

/** Última propiedad por la que consultó un lead: lo que necesita el botón de WhatsApp. */
export interface LeadInterestProperty {
  address: string | null
  listing_url: string | null
}

export interface LeadPropertyRepository {
  findById(id: string, orgId: string): Promise<LeadProperty | null>
  findByLead(leadId: string, orgId: string): Promise<LeadProperty[]>
  findByLeadAndProperty(leadId: string, propertyId: string, orgId: string): Promise<LeadProperty | null>
  /** Relaciones del lead con datos de la propiedad (JOIN properties) para la UI. */
  findByLeadWithProperty(leadId: string, orgId: string): Promise<LeadPropertyWithProperty[]>
  /** Leads interesados en una propiedad (JOIN leads + users) para la pestaña Interesados. */
  findInterestedByProperty(propertyId: string, orgId: string): Promise<InterestedLeadRow[]>
  /**
   * Cuántas propiedades de interés hay en cada estado, contando sólo las de
   * leads COMPRADORES. Es el equivalente comprador de la cola de captación:
   * después de calificar a un comprador el trabajo no se mide en etapas del
   * lead sino en propiedades mostradas, y ese conteo no existía en ningún lado.
   *
   * Devuelve un mapa status → cantidad; los estados sin filas no aparecen.
   */
  countBuyerStatusBreakdown(orgId: string, agentId?: string): Promise<Record<string, number>>
  /** lead_id → última propiedad de interés, para todos los leads de la org (listado). */
  findLatestPropertyByLead(orgId: string): Promise<Record<string, LeadInterestProperty>>
  save(leadProperty: LeadProperty): Promise<void>
  delete(id: string, orgId: string): Promise<void>
}
