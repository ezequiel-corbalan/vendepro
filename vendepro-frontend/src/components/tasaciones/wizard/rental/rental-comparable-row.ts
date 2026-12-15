import type { AppraisalCurrency } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'

export type RentalComparableRow = WizardState['comparables'][number]

export function emptyRentalComparable(currency: AppraisalCurrency): RentalComparableRow {
  return {
    kind: 'publicacion', zonaprop_url: null, address: null, total_area: null, covered_area: null,
    price: null, usd_per_m2: null, days_on_market: null, views_per_day: null, age: null,
    closing_price_usd: null, closed_at: null, source_sold_property_id: null,
    currency,
  }
}
