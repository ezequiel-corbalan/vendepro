import type {
  TemplateBlock, HydratedBlock, AppraisalContext,
  ResolvedVars, BlockOverrides, RenderMode,
} from './types'
import { blockLayout } from '@/lib/sale-report'

export interface HydrateInput {
  snapshot: TemplateBlock[]
  overrides: BlockOverrides
  appraisal: AppraisalContext
  resolvedVars: ResolvedVars
  mode: RenderMode
}

export function hydrateBlocks(input: HydrateInput): HydratedBlock[] {
  const filtered = (input.mode === 'print')
    ? input.snapshot.filter(b => b.include_in_pdf !== false)
    : [...input.snapshot]

  const sorted = [...filtered].sort((a, b) => a.sort_order - b.sort_order)

  return sorted.map(block => {
    const resolved: Record<string, unknown> = { ...block.data }

    const data = block.data as Record<string, unknown>
    const source = data.source as string | undefined

    if (source === 'appraisal.swot' && input.appraisal.swot) {
      Object.assign(resolved, input.appraisal.swot)
    }
    if (source === 'appraisal.prices' && input.appraisal.prices) {
      Object.assign(resolved, input.appraisal.prices)
    }
    if (source === 'appraisal.*') {
      Object.assign(resolved, {
        property_address: input.appraisal.property_address,
        neighborhood: input.appraisal.neighborhood,
        city: input.appraisal.city,
        property_type: input.appraisal.property_type,
        covered_area: input.appraisal.covered_area,
        total_area: input.appraisal.total_area,
        semi_area: input.appraisal.semi_area,
        weighted_area: input.appraisal.weighted_area,
      })
    }
    if (source === 'appraisal.comparables') {
      ;(resolved as any).comparables = input.appraisal.comparables
    }

    // Alquiler: dos páginas usan un dato que se carga en otra (la métrica del
    // barrio y la leyenda legal de la portada), para no pedirlo dos veces.
    if (input.appraisal.operation_type === 'alquiler') {
      if (block.type === 'rental_value') resolved.metrics = blockData(input, 'rental_metrics')
      if (block.type === 'numbered_steps' && data.show_agent_contact) {
        resolved.legal_text = blockData(input, 'cover')?.legal_text
      }
    }

    // Informe de venta para imprimir: la leyenda legal de la portada va también al cierre.
    if (block.type === 'work_conditions' && blockLayout(block.data) && !resolved.legal_text) {
      resolved.legal_text = blockData(input, 'cover')?.legal_text
    }

    const varsArr = Array.isArray(data.vars) ? (data.vars as string[]) : []
    const chartVars = [data.chart_1_var, data.chart_2_var].filter(Boolean) as string[]
    const allRefs = [...varsArr, ...chartVars]
    if (allRefs.length) {
      const out: Record<string, { value: string; type: string }> = {}
      for (const k of allRefs) {
        const v = input.resolvedVars[k]
        if (v) out[k] = v
      }
      ;(resolved as any).vars_resolved = out
    }

    const ov = input.overrides[block.id]
    const finalData = ov ? { ...resolved, ...ov } : resolved

    return { ...block, resolved_data: finalData }
  })
}

/** Datos de otro bloque del mismo informe, con los cambios de esta tasación aplicados. */
function blockData(input: HydrateInput, type: TemplateBlock['type']): Record<string, any> | undefined {
  const b = input.snapshot.find((x) => x.type === type)
  return b ? { ...(b.data as Record<string, any>), ...(input.overrides[b.id] ?? {}) } : undefined
}
