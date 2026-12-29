import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ImportPropertyResponsablesUseCase } from '../../../src/application/use-cases/integrations/import-property-responsables'
import { OrgIntegration } from '../../../src/domain/entities/org-integration'

const integrationRepo = { findByOrgAndProvider: vi.fn(), save: vi.fn(), findEnabledByProvider: vi.fn() } as any
const userRepo = { findByOrg: vi.fn() } as any
const linkRepo = { findPropertyIds: vi.fn(), findPropertyId: vi.fn(), save: vi.fn() } as any
const propertyRepo = { findById: vi.fn(), update: vi.fn() } as any
const leadRepo = { findNewBuyerLeadsWithProperty: vi.fn(), findById: vi.fn(), save: vi.fn() } as any

const uc = () => new ImportPropertyResponsablesUseCase(integrationRepo, userRepo, linkRepo, propertyRepo, leadRepo)
const integration = (config: Record<string, unknown> = {}) => OrgIntegration.create({
  id: 'i1', org_id: 'org_mg', provider: 'kiteprop', credentials_encrypted: 'enc', enabled: true,
  config_json: JSON.stringify(config),
})
const savedConfig = () => (integrationRepo.save.mock.calls[0][0] as OrgIntegration).getConfig()

const SHEET = 'property_id\tresponsable\tdireccion\n501\tRocio\tA 1\n502\tandres\tB 2\n503\tDanila\tC 3\n504\t\tD 4'

describe('ImportPropertyResponsablesUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    integrationRepo.findByOrgAndProvider.mockResolvedValue(integration({ agent_map: { '7': 'u-x' } }))
    integrationRepo.save.mockResolvedValue(undefined)
    userRepo.findByOrg.mockResolvedValue([
      { id: 'u-rocio', full_name: 'Rocio Corbalan', email: 'rocio@mg.com' },
      { id: 'u-andres', full_name: 'Andrés Giunta', email: 'andres@dein.com' },
      { id: 'u-dani', full_name: 'Dani Lopez', email: 'dl@mg.com' },
    ])
    linkRepo.findPropertyIds.mockResolvedValue({})
    propertyRepo.findById.mockResolvedValue(null)
    propertyRepo.update.mockResolvedValue(undefined)
    leadRepo.findNewBuyerLeadsWithProperty.mockResolvedValue([])
    leadRepo.save.mockResolvedValue(undefined)
  })

  it('guarda el mapa aviso → usuario, preserva el resto de la config y avisa los nombres que no reconoce', async () => {
    const res = await uc().execute({ orgId: 'org_mg', text: SHEET })

    expect(res).toMatchObject({ ok: true, assigned: 2, without_responsable: 1, properties_pending: 2 })
    expect(res.unmatched).toEqual([{ name: 'Danila', properties: 1 }])
    expect(savedConfig().property_agent_map).toEqual({ '501': 'u-rocio', '502': 'u-andres' })
    expect(savedConfig().agent_map).toEqual({ '7': 'u-x' })
  })

  it('un nombre resuelto a mano se aplica y se recuerda para la próxima carga', async () => {
    const res = await uc().execute({ orgId: 'org_mg', text: SHEET, name_map: { Danila: 'u-dani', Fantasma: 'u-no-existe' } })
    expect(res.unmatched).toEqual([])
    expect(savedConfig().property_agent_map['503']).toBe('u-dani')
    expect(savedConfig().responsable_name_map).toEqual({ danila: 'u-dani' })

    // Próxima carga sin name_map: usa lo guardado.
    integrationRepo.findByOrgAndProvider.mockResolvedValue(integration({ responsable_name_map: { danila: 'u-dani' } }))
    integrationRepo.save.mockClear()
    const again = await uc().execute({ orgId: 'org_mg', text: SHEET })
    expect(again.unmatched).toEqual([])
  })

  it('a las propiedades que ya están en VendéPro les pone el responsable (sólo si cambió)', async () => {
    linkRepo.findPropertyIds.mockResolvedValue({ '501': 'p-1', '502': 'p-2' })
    propertyRepo.findById.mockImplementation(async (id: string) =>
      id === 'p-1' ? { id, agent_id: 'u-admin' } : { id, agent_id: 'u-andres' })

    const res = await uc().execute({ orgId: 'org_mg', text: SHEET })

    expect(propertyRepo.update).toHaveBeenCalledTimes(1)
    expect(propertyRepo.update).toHaveBeenCalledWith('p-1', 'org_mg', { agent_id: 'u-rocio' })
    expect(res).toMatchObject({ properties_updated: 1, properties_pending: 0 })
  })

  it('reacomoda los leads en "nuevo" según su primera propiedad; no toca los demás', async () => {
    linkRepo.findPropertyIds.mockResolvedValue({ '501': 'p-1' })
    leadRepo.findNewBuyerLeadsWithProperty.mockResolvedValue([
      // l1: consultó primero por p-1 (Rocio) y después por otra → va a Rocio.
      { lead_id: 'l1', assigned_to: 'u-admin', property_id: 'p-1', property_agent_id: 'u-admin', property_source: 'kiteprop' },
      { lead_id: 'l1', assigned_to: 'u-admin', property_id: 'p-9', property_agent_id: 'u-andres', property_source: 'manual' },
      // l2: ya es del responsable → nada.
      { lead_id: 'l2', assigned_to: 'u-rocio', property_id: 'p-1', property_agent_id: 'u-rocio', property_source: 'kiteprop' },
      // l3: propiedad importada de KiteProp fuera de la planilla → agente no confiable.
      { lead_id: 'l3', assigned_to: 'u-admin', property_id: 'p-7', property_agent_id: 'u-andres', property_source: 'kiteprop' },
      // l4: captación cargada a mano → vale su agente.
      { lead_id: 'l4', assigned_to: 'u-admin', property_id: 'p-8', property_agent_id: 'u-andres', property_source: 'manual' },
    ])
    const leads: Record<string, any> = {}
    leadRepo.findById.mockImplementation(async (id: string) =>
      (leads[id] = { id, stage: 'nuevo', update: vi.fn() }))

    const res = await uc().execute({ orgId: 'org_mg', text: SHEET })

    expect(res.leads_reassigned).toBe(2)
    expect(leads.l1.update).toHaveBeenCalledWith({ assigned_to: 'u-rocio' })
    expect(leads.l4.update).toHaveBeenCalledWith({ assigned_to: 'u-andres' })
    expect(leads.l2).toBeUndefined()
    expect(leads.l3).toBeUndefined()
  })

  it('no guarda nada si la planilla no se puede leer o no hay integración', async () => {
    const bad = await uc().execute({ orgId: 'org_mg', text: 'cualquier cosa' })
    expect(bad.ok).toBe(false)
    expect(integrationRepo.save).not.toHaveBeenCalled()

    integrationRepo.findByOrgAndProvider.mockResolvedValue(null)
    expect((await uc().execute({ orgId: 'org_mg', text: SHEET })).ok).toBe(false)
  })
})
