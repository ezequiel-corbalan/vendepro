// ============================================================
// Completitud de bloques de tasación.
//
// Decide si un bloque tiene datos suficientes para publicarse.
// Solo los bloques que dependen de los datos de la tasación
// (binding_mode 'tasacion') pueden quedar "incompletos": el asesor
// no cargó los m², el FODA, los precios o los comparables.
//
// Los bloques estáticos / de organización (propuesta, servicios,
// metodología, etc.) traen su contenido del template y se consideran
// siempre completos.
//
// Uso:
//   - TemplateRenderer en modo edición: muestra el bloque incompleto
//     con un recuadro de aviso ("no se va a publicar").
//   - TemplateRenderer publicado (landing / PDF): excluye el bloque.
// ============================================================

import type { AppraisalContext, TemplateBlock } from './types'
import { hasRentalMetrics } from './blocks/rental/RentalMetricsBlock'
import { hasRentalConditions } from './blocks/rental/RentalConditionsBlock'
import { hasNumberedStepsContent } from './blocks/rental/NumberedStepsBlock'
import { blockLayout } from '@/lib/sale-report'
import { proposalItems } from './blocks/sale/SaleProposalBlock'
import { hasSaleMarket } from './blocks/sale/SaleMarketBlock'
import { hasSaleFunnel } from './blocks/sale/SaleFunnelBlock'
import { hasSaleHistory } from './blocks/sale/SaleHistoryBlock'
import { hasSaleZone } from './blocks/sale/SaleZoneBlock'
import { hasSaleConditions } from './blocks/sale/SaleConditionsBlock'

export interface BlockCompleteness {
  complete: boolean
  /** Qué falta completar, para el aviso. null cuando está completo. */
  missingLabel: string | null
}

function hasText(v: unknown): boolean {
  return typeof v === 'string' && v.trim().length > 0
}

function hasPositiveNum(v: unknown): boolean {
  return typeof v === 'number' && Number.isFinite(v) && v > 0
}

export function getBlockCompleteness(
  block: Pick<TemplateBlock, 'type' | 'data'>,
  appraisal: AppraisalContext,
): BlockCompleteness {
  const ok: BlockCompleteness = { complete: true, missingLabel: null }
  const missing = (label: string): BlockCompleteness => ({ complete: false, missingLabel: label })

  // Diseño de venta para imprimir: una página sin datos no sale. Los bloques
  // sin `layout` (todas las tasaciones anteriores) siguen las reglas de abajo.
  // Se mira resolved_data para contar lo cargado en esta tasación.
  const layout = blockLayout(block.data)
  if (layout) {
    const d = { ...(block.data as object), ...((block as { resolved_data?: object }).resolved_data ?? {}) } as any
    switch (block.type) {
      case 'cover':
        return layout === 'report' || hasPositiveNum(appraisal.prices?.suggested) ? ok : missing('el precio sugerido')
      case 'price_projection':
        return hasPositiveNum(appraisal.prices?.suggested) ? ok : missing('el precio sugerido')
      case 'proposal_commercial': return proposalItems(d).length > 0 ? ok : missing('los puntos de la propuesta')
      case 'market_stats': return hasSaleMarket(d) ? ok : missing('cuántas propiedades se publican y se venden')
      case 'funnel_chart': return hasSaleFunnel(d) ? ok : missing('las vistas o las etapas del aviso')
      case 'notary_charts': return hasSaleHistory(d) ? ok : missing('los datos históricos')
      case 'zone_map': return hasSaleZone(d) ? ok : missing('los valores de la zona')
      case 'work_conditions': return hasSaleConditions(d) ? ok : missing('los honorarios o la documentación')
    }
  }

  switch (block.type) {
    case 'property_data':
      return hasPositiveNum(appraisal.covered_area) || hasPositiveNum(appraisal.total_area)
        ? ok
        : missing('los metros cuadrados de la propiedad')

    case 'swot': {
      const s = appraisal.swot
      const anyFilled = !!s && (hasText(s.strengths) || hasText(s.weaknesses) || hasText(s.opportunities) || hasText(s.threats))
      return anyFilled ? ok : missing('el análisis FODA')
    }

    case 'price_projection': {
      const p = appraisal.prices
      const anyPrice = !!p && (hasPositiveNum(p.suggested) || hasPositiveNum(p.test) || hasPositiveNum(p.expected_close))
      return anyPrice ? ok : missing('los precios de la tasación')
    }

    case 'comparables_list': {
      const variant = (block.data as { variant?: string } | undefined)?.variant
      const kind = variant === 'reserved' ? 'venta' : 'publicacion'
      const count = (appraisal.comparables ?? []).filter(c => (c.kind ?? 'publicacion') === kind).length
      return count > 0 ? ok : missing(kind === 'venta' ? 'al menos una propiedad vendida en la zona' : 'al menos una propiedad comparable')
    }

    // ── Alquiler ──
    case 'rental_value':
    case 'rental_strategy':
      return hasPositiveNum(appraisal.prices?.suggested) ? ok : missing('el valor de publicación recomendado')

    case 'rental_metrics':
      // Sin métricas (o con menos de 10 casos) la página no sale.
      return hasRentalMetrics(block.data as any) ? ok : missing('las métricas de alquiler (mínimo 10 casos)')

    case 'rental_conditions':
      return hasRentalConditions(block.data as any) ? ok : missing('los honorarios o las condiciones del contrato')

    case 'numbered_steps':
      return hasNumberedStepsContent(block.data as any) ? ok : missing('al menos un paso')

    case 'heading':
      return hasText((block.data as { text?: unknown }).text) ? ok : missing('el texto del título')

    case 'rich_text': {
      const html = (block.data as { html?: unknown }).html
      // Consideramos vacío si al sacar tags no queda texto.
      const text = typeof html === 'string' ? html.replace(/<[^>]*>/g, '').trim() : ''
      return text.length > 0 ? ok : missing('el texto del párrafo')
    }

    case 'image':
      return hasText((block.data as { url?: unknown }).url) ? ok : missing('la imagen')

    case 'gallery': {
      const imgs = (block.data as { images?: unknown }).images
      return Array.isArray(imgs) && imgs.length > 0 ? ok : missing('al menos una imagen en la galería')
    }

    case 'callout':
      return hasText((block.data as { text?: unknown }).text) ? ok : missing('el texto destacado')

    case 'button_link': {
      const d = block.data as { label?: unknown; url?: unknown }
      return hasText(d.label) && hasText(d.url) ? ok : missing('el texto y el enlace del botón')
    }

    default:
      // cover, work_conditions, divider y bloques estáticos / de organización
      // siempre se consideran completos.
      return ok
  }
}
