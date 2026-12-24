import type { OrgIntegrationRepository } from '../../ports/repositories/org-integration-repository'
import type { UserRepository } from '../../ports/repositories/user-repository'
import type { PropertyLinkRepository } from '../../ports/repositories/property-link-repository'
import type { PropertyRepository } from '../../ports/repositories/property-repository'
import type { LeadRepository } from '../../ports/repositories/lead-repository'
import {
  matchResponsable,
  normalizeResponsableName,
  parseResponsablesSheet,
} from '../../../domain/rules/property-responsables'

const PROVIDER = 'kiteprop'

export interface ImportPropertyResponsablesInput {
  orgId: string
  /** La planilla pegada desde la hoja (tabulada) o el contenido de un CSV. */
  text: string
  /**
   * Nombres que no se reconocen solos → usuario elegido a mano en la pantalla.
   * La clave es el nombre como figura en la planilla. Se recuerda para la próxima carga.
   */
  name_map?: Record<string, string>
}

export interface ImportPropertyResponsablesResult {
  ok: boolean
  error?: string
  /** Propiedades de la planilla que quedaron con responsable. */
  assigned: number
  /** Nombres de la planilla que no corresponden a ningún usuario (y cuántas propiedades tienen). */
  unmatched: Array<{ name: string; properties: number }>
  /** Filas con ID pero sin responsable escrito. */
  without_responsable: number
  /** Propiedades ya cargadas en VendéPro a las que se les cambió el responsable. */
  properties_updated: number
  /** Propiedades de la planilla que todavía no existen en VendéPro (se aplican cuando entre la primera consulta). */
  properties_pending: number
  /** Leads compradores en "nuevo" que pasaron al responsable de su propiedad. */
  leads_reassigned: number
}

/**
 * Carga la planilla de responsables de propiedades de KiteProp.
 *
 * 1. Guarda `property_agent_map` (id de aviso → usuario) en la config de la
 *    integración: el sync lo usa para las propiedades que todavía no existen acá.
 * 2. A las propiedades que YA están en VendéPro les pone ese responsable
 *    (`properties.agent_id`), que es de donde lee el sync para las vinculadas:
 *    después se puede corregir desde la ficha de la propiedad.
 * 3. Reacomoda los leads compradores que siguen en `nuevo` (nadie los trabajó):
 *    pasan al responsable de la primera propiedad por la que consultaron. Los
 *    que ya están en gestión no se tocan.
 *
 * La planilla manda: reemplaza el mapa anterior completo.
 */
export class ImportPropertyResponsablesUseCase {
  constructor(
    private readonly integrationRepo: OrgIntegrationRepository,
    private readonly userRepo: UserRepository,
    private readonly propertyLinkRepo: PropertyLinkRepository,
    private readonly propertyRepo: PropertyRepository,
    private readonly leadRepo: LeadRepository,
  ) {}

  async execute(input: ImportPropertyResponsablesInput): Promise<ImportPropertyResponsablesResult> {
    const empty = { assigned: 0, unmatched: [], without_responsable: 0, properties_updated: 0, properties_pending: 0, leads_reassigned: 0 }

    const integration = await this.integrationRepo.findByOrgAndProvider(input.orgId, PROVIDER)
    if (!integration) return { ok: false, error: 'La integración KiteProp no está configurada', ...empty }

    const parsed = parseResponsablesSheet(input.text)
    if (parsed.error) return { ok: false, error: parsed.error, ...empty }
    if (parsed.rows.length === 0) return { ok: false, error: 'La planilla no tiene filas con responsable', ...empty }

    const users = (await this.userRepo.findByOrg(input.orgId)).map((u) => ({ id: u.id, full_name: u.full_name, email: u.email }))
    const userIds = new Set(users.map((u) => u.id))

    // Elecciones manuales: las guardadas de cargas anteriores + las de esta.
    const config = integration.getConfig()
    const nameMap: Record<string, string> = {}
    const savedNames = (config.responsable_name_map && typeof config.responsable_name_map === 'object')
      ? (config.responsable_name_map as Record<string, string>) : {}
    for (const [k, v] of Object.entries({ ...savedNames, ...(input.name_map ?? {}) })) {
      const key = normalizeResponsableName(k)
      if (key && typeof v === 'string' && userIds.has(v)) nameMap[key] = v
    }

    // id de aviso → usuario
    const propertyAgentMap: Record<string, string> = {}
    const unmatched = new Map<string, { name: string; properties: number }>()
    for (const row of parsed.rows) {
      const key = normalizeResponsableName(row.responsable)
      const userId = nameMap[key] ?? matchResponsable(row.responsable, users)
      if (userId) {
        propertyAgentMap[row.external_id] = userId
      } else {
        const entry = unmatched.get(key) ?? { name: row.responsable.trim(), properties: 0 }
        entry.properties++
        unmatched.set(key, entry)
      }
    }

    integration.setConfig({ ...config, property_agent_map: propertyAgentMap, responsable_name_map: nameMap })
    await this.integrationRepo.save(integration)

    // Propiedades que ya existen en VendéPro: el responsable queda en la propiedad.
    const externalIds = Object.keys(propertyAgentMap)
    const linked = await this.propertyLinkRepo.findPropertyIds(input.orgId, PROVIDER, externalIds)
    let propertiesUpdated = 0
    const confirmedPropertyIds = new Set<string>()
    for (const externalId of externalIds) {
      const propertyId = linked[externalId]
      if (!propertyId) continue
      confirmedPropertyIds.add(propertyId)
      const property = await this.propertyRepo.findById(propertyId, input.orgId)
      if (property && property.agent_id !== propertyAgentMap[externalId]) {
        await this.propertyRepo.update(propertyId, input.orgId, { agent_id: propertyAgentMap[externalId] })
        propertiesUpdated++
      }
    }
    // Dos avisos pueden apuntar a la misma propiedad local con responsables
    // distintos en la planilla: ahí vale el último aplicado, igual que arriba.
    const agentByProperty = new Map<string, string>()
    for (const externalId of externalIds) {
      const propertyId = linked[externalId]
      const agent = propertyAgentMap[externalId]
      if (propertyId && agent) agentByProperty.set(propertyId, agent)
    }

    // Leads compradores sin trabajar → responsable de su primera propiedad.
    let leadsReassigned = 0
    const seenLeads = new Set<string>()
    for (const row of await this.leadRepo.findNewBuyerLeadsWithProperty(input.orgId)) {
      if (seenLeads.has(row.lead_id)) continue
      seenLeads.add(row.lead_id) // sólo cuenta la primera propiedad del lead
      // Responsable confiable: el de la planilla, o el de una captación cargada a
      // mano en VendéPro. Una propiedad importada sola de KiteProp y fuera de la
      // planilla tiene un agente adivinado: no alcanza para mover un lead.
      const responsable = agentByProperty.get(row.property_id)
        ?? (row.property_source !== 'kiteprop' ? row.property_agent_id : null)
      if (!responsable || !userIds.has(responsable) || responsable === row.assigned_to) continue
      const lead = await this.leadRepo.findById(row.lead_id, input.orgId)
      if (!lead || lead.stage !== 'nuevo') continue
      lead.update({ assigned_to: responsable })
      await this.leadRepo.save(lead)
      leadsReassigned++
    }

    return {
      ok: true,
      assigned: externalIds.length,
      unmatched: [...unmatched.values()].sort((a, b) => b.properties - a.properties),
      without_responsable: parsed.withoutResponsable,
      properties_updated: propertiesUpdated,
      properties_pending: externalIds.filter((id) => !linked[id]).length,
      leads_reassigned: leadsReassigned,
    }
  }
}
