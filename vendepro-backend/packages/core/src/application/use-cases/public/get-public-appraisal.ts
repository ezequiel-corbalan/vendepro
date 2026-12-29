import type { AppraisalRepository } from '../../ports/repositories/appraisal-repository'
import type { TemplateBlockRepository } from '../../ports/repositories/template-block-repository'
import type { OrgVariableRepository } from '../../ports/repositories/org-variable-repository'
import type { AppraisalProps } from '../../../domain/entities/appraisal'
import type { TemplateBlock } from '../../../domain/entities/template-block'

export type ResolvedVars = Record<string, { value: string; type: string }>

/**
 * Campos de la tasación que se publican en `/t/<slug>`. Es una lista CERRADA:
 * un campo nuevo en la entidad NO sale a la web hasta que se agrega acá.
 * Nunca van el teléfono ni el email del propietario.
 */
const PUBLIC_APPRAISAL_FIELDS = [
  'id', 'org_id', 'agent_id', 'public_slug', 'status',
  'property_address', 'neighborhood', 'city', 'property_type',
  'covered_area', 'total_area', 'semi_area', 'weighted_area',
  'strengths', 'weaknesses', 'opportunities', 'threats', 'publication_analysis',
  'suggested_price', 'test_price', 'expected_close_price', 'usd_per_m2',
  'operation_type', 'currency',
  'contact_name',
  'template_id', 'template_snapshot_json', 'template_synced_at', 'block_overrides_json',
  'proposal', 'market_situation', 'work_conditions', 'video_links',
  'comparables', 'agent_name',
  'created_at', 'updated_at',
] as const satisfies ReadonlyArray<keyof AppraisalProps>

export type PublicAppraisal = Pick<AppraisalProps, typeof PUBLIC_APPRAISAL_FIELDS[number]> & {
  rental: AppraisalProps['rental']
}

export interface PublicAgent {
  name: string | null
  phone: string | null
  email: string | null
  photo_url: string | null
}

/** Proyección pública de una tasación. Pura, para poder testearla sin base. */
export function toPublicAppraisal(props: AppraisalProps): PublicAppraisal {
  const out: Record<string, unknown> = {}
  for (const k of PUBLIC_APPRAISAL_FIELDS) out[k] = (props as any)[k] ?? null
  const isRental = props.operation_type === 'alquiler'
  // El precio de cierre no existe en alquiler.
  if (isRental) out.expected_close_price = null
  // El mínimo para negociar es interno salvo que el asesor lo active.
  let rental = isRental && props.rental ? { ...props.rental } : null
  if (rental && rental.show_min_price !== true) {
    delete rental.min_price
    delete rental.show_min_price
  }
  out.rental = rental
  return out as PublicAppraisal
}

export interface GetPublicAppraisalResult {
  appraisal: PublicAppraisal
  /** Datos de contacto del ASESOR (portada y cierre del informe). */
  agent: PublicAgent | null
  org: { name: string; logo_url: string | null; brand_color: string | null }
  blocks: TemplateBlock[]
  resolved_vars: ResolvedVars
}

function extractVarKeys(snapshot: unknown[]): string[] {
  const keys = new Set<string>()
  for (const b of snapshot) {
    const data = (b as any)?.data
    if (!data) continue
    if (Array.isArray(data.vars)) {
      for (const k of data.vars) keys.add(String(k))
    }
    if (data.chart_1_var) keys.add(String(data.chart_1_var))
    if (data.chart_2_var) keys.add(String(data.chart_2_var))
  }
  return Array.from(keys)
}

export class GetPublicAppraisalUseCase {
  constructor(
    private readonly appraisalRepo: AppraisalRepository,
    private readonly templateBlockRepo: TemplateBlockRepository,
    private readonly varsRepo?: OrgVariableRepository,
  ) {}

  async execute(idOrSlug: string): Promise<GetPublicAppraisalResult | null> {
    const result = await this.appraisalRepo.findPublicByIdOrSlugWithOrg(idOrSlug)
    if (!result) return null

    const blocks = await this.templateBlockRepo.findEnabledByOrg(result.appraisal.org_id)

    let resolved_vars: ResolvedVars = {}
    if (this.varsRepo && result.appraisal.template_snapshot_json) {
      let snapshot: unknown[]
      const raw = result.appraisal.template_snapshot_json
      if (typeof raw === 'string') {
        try { snapshot = JSON.parse(raw) } catch { snapshot = [] }
      } else if (Array.isArray(raw)) {
        snapshot = raw
      } else {
        snapshot = []
      }
      const keys = extractVarKeys(snapshot)
      if (keys.length > 0) {
        const map = await this.varsRepo.resolveKeys(result.appraisal.org_id, keys)
        for (const [k, v] of Object.entries(map)) {
          resolved_vars[k] = { value: v.value, type: v.value_type }
        }
      }
    }

    return {
      appraisal: toPublicAppraisal(result.appraisal.toObject()),
      agent: result.agent ?? null,
      org: result.org,
      blocks,
      resolved_vars,
    }
  }
}
