import type { ReactNode } from 'react'
import type { AppraisalContext, HydratedBlock } from '../../types'
import { blockLayout } from '@/lib/sale-report'
import { RentalCoverBlock } from '../rental/RentalCoverBlock'
import { RentalPropertyBlock } from '../rental/RentalPropertyBlock'
import { RentalShowcaseBlock } from '../rental/RentalShowcaseBlock'
import type { BlockAttrs } from '../rental/rental-ui'
import { SaleComparablesBlock } from './SaleComparablesBlock'
import { SaleConditionsBlock } from './SaleConditionsBlock'
import { SaleFunnelBlock } from './SaleFunnelBlock'
import { SaleHistoryBlock } from './SaleHistoryBlock'
import { SaleMarketBlock } from './SaleMarketBlock'
import { SaleProposalBlock } from './SaleProposalBlock'
import { SaleSheetBlock } from './SaleSheetBlock'
import { SaleValueBlock } from './SaleValueBlock'
import { SaleZoneBlock } from './SaleZoneBlock'

/**
 * Bloques de venta con el diseño para imprimir. Sólo los que traen `layout`:
 * para cualquier otro devuelve undefined y se dibuja el de siempre.
 */
export function renderSaleReportBlock(block: HydratedBlock, appraisal: AppraisalContext, attrs: BlockAttrs): ReactNode | undefined {
  const layout = blockLayout(block.resolved_data)
  if (!layout) return undefined
  const props = { data: block.resolved_data as any, appraisal, attrs }
  switch (block.type) {
    case 'cover': return layout === 'sheet' ? <SaleSheetBlock {...props} /> : <RentalCoverBlock {...props} />
    case 'proposal_commercial': return <SaleProposalBlock {...props} />
    case 'services_grid': return <RentalShowcaseBlock {...props} />
    case 'market_stats': return <SaleMarketBlock {...props} />
    case 'funnel_chart': return <SaleFunnelBlock {...props} />
    case 'notary_charts': return <SaleHistoryBlock {...props} />
    case 'property_data': return <RentalPropertyBlock {...props} />
    case 'zone_map': return <SaleZoneBlock {...props} />
    case 'comparables_list': return <SaleComparablesBlock {...props} />
    case 'price_projection': return <SaleValueBlock {...props} />
    case 'work_conditions': return <SaleConditionsBlock {...props} />
    default: return undefined
  }
}
