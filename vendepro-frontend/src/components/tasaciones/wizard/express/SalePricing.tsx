'use client'
import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { StatTile } from '@/components/ui/StatTile'
import { Text } from '@/components/ui/Typography'
import { useToast } from '@/components/ui/Toast'
import { formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import { comparableArea, summarizeSaleMarket } from '@/lib/sale-appraisal-math'
import { hasSurfaceErrors } from '@/lib/appraisal-validation'
import type { SurfaceWeights } from '@/lib/surface-weights'
import { suggestAppraisalPricing } from '../../shared/api'
import type { WizardState } from '../use-wizard-form'

interface Props {
  property: WizardState['property']
  comparables: WizardState['comparables']
  details: WizardState['details']
  weights: SurfaceWeights
  onPatchDetails: (patch: Partial<WizardState['details']>) => void
}

/** Lo que dicen los comparables y los tres precios propuestos a partir de eso. */
export function SalePricing({ property, comparables, details, weights, onPatchDetails }: Props) {
  const [busy, setBusy] = useState(false)
  const [rationale, setRationale] = useState<string | null>(null)
  const { toast } = useToast()
  const area = hasSurfaceErrors(property) ? null : comparableArea(property, weights)
  const market = summarizeSaleMarket(comparables, area, weights)
  const base = market.baseValue

  if (base === null || !area) {
    return (
      <Text size="sm" tone="muted">
        {market.count === 0
          ? 'Sumá comparables con precio y metros y calculamos el valor por m².'
          : 'Cargá los metros de la propiedad y calculamos cuánto vale según los comparables.'}
      </Text>
    )
  }

  const propose = async () => {
    setBusy(true)
    setRationale(null)
    try {
      const r = await suggestAppraisalPricing({
        property: {
          address: property.address, neighborhood: property.neighborhood, property_type: property.property_type,
          weighted_area: area, covered_area: property.covered_area, total_area: property.total_area,
        },
        comparables: comparables.map((c) => ({
          address: c.address, kind: c.kind, total_area: c.total_area, price: c.price, closing_price_usd: c.closing_price_usd,
          usd_per_m2: c.usd_per_m2, days_on_market: c.days_on_market, views_per_day: c.views_per_day,
        })),
        swot: { strengths: details.strengths ?? null, weaknesses: details.weaknesses ?? null },
      })
      onPatchDetails({
        suggested_price: r.suggested_price, test_price: r.test_price,
        expected_close_price: r.expected_close_price, usd_per_m2: r.usd_per_m2,
      })
      setRationale(r.rationale || null)
    } catch {
      // Sin IA la cuenta sigue siendo válida: se propone sólo el valor que sale
      // de los comparables. Los otros dos precios son criterio del asesor.
      onPatchDetails({ suggested_price: base, usd_per_m2: Math.round(base / area) })
      toast('La IA no respondió: pusimos el valor que sale de los comparables. Completá prueba y cierre.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          label={market.count === 1 ? 'Valor por m² de 1 comparable' : `Mediana de ${market.count} comparables`}
          value={`${formatMoney(market.median, 'USD')} / m²`}
        />
        <StatTile label="Del más bajo al más alto, por m²" value={`${formatMoney(market.min, 'USD')} a ${formatNumber(market.max)}`} />
        <StatTile label={`Por los ${formatArea(area)} m² de la propiedad`} value={formatMoney(base, 'USD')} />
      </div>
      <Button variant="outline" onClick={propose} loading={busy} icon={<Sparkles className="h-4 w-4" />}>Proponer precios</Button>
      {rationale && <Alert tone="info" title="Por qué estos precios (no sale en el informe)">{rationale}</Alert>}
    </div>
  )
}
