import type { AppraisalContext } from '../../types'
import {
  formatArea, formatMoney, recommendedVsMarketText, summarizeRentalMarket, testVsMarketText,
} from '@/lib/rental-appraisal-math'
import { autoWhyPoints, textInputFromContext } from '@/lib/rental-appraisal-texts'
import { hasRentalMetrics, neighborhoodMetric, type RentalMetricsData } from './RentalMetricsBlock'
import {
  ACCENT, HeroCard, NumberedList, OutlineCard, ReportPage, SectionTitle, SoftCard,
  addressWithUnit, plural, text, type BlockAttrs,
} from './rental-ui'

interface Props { data: { title?: string; metrics?: RentalMetricsData }; appraisal: AppraisalContext; attrs: BlockAttrs }

/** Mercado de la tasación: comparables de publicación contra los valores propuestos. */
export function rentalMarket(appraisal: AppraisalContext) {
  const currency = appraisal.currency ?? 'ARS'
  return summarizeRentalMarket({
    recommendedPrice: appraisal.prices?.suggested,
    testPrice: appraisal.prices?.test,
    coveredArea: appraisal.covered_area,
    currency,
    comparables: (appraisal.comparables ?? [])
      .filter((c) => (c.kind ?? 'publicacion') === 'publicacion')
      .map((c) => ({ price: c.price, covered_area: c.covered_area, currency: c.currency ?? 'USD' })),
  })
}

export function RentalValueBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  const currency = appraisal.currency ?? 'ARS'
  const recommended = formatMoney(appraisal.prices?.suggested, currency)
  if (!recommended) return null

  const market = rentalMarket(appraisal)
  const testPrice = formatMoney(appraisal.prices?.test, currency)
  const minPrice = r.show_min_price === true ? formatMoney(r.min_price, currency) : null
  const trialDays = r.trial_days ?? 10

  const covered = formatArea(appraisal.covered_area)
  const subtitle = [
    addressWithUnit(appraisal),
    r.rooms ? plural(r.rooms, 'ambiente', 'ambientes') : null,
    covered ? `${covered} m² cubiertos` : null,
  ].filter(Boolean).join(' · ')

  const frequency = text(r.adjustment_frequency)
  const index = text(r.adjustment_index)
  const priceNote = ['por mes, más expensas', frequency && index ? `ajuste ${frequency.toLowerCase()} por ${index}` : null]
    .filter(Boolean).join(' · ')

  const testNote = testVsMarketText(market.test)
  const recommendedNote = recommendedVsMarketText(market.recommended)
  // Lo que escribió el asesor; si no escribió nada, los motivos salen de los datos.
  const written = (r.why_points ?? []).filter((p) => text(p.title) && text(p.body))
  const hood = data.metrics && hasRentalMetrics(data.metrics) ? neighborhoodMetric(data.metrics, appraisal) : null
  const whyPoints = written.length > 0 ? written : autoWhyPoints(textInputFromContext(appraisal, hood))

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'El valor que recomendamos'} subtitle={subtitle} appraisal={appraisal}>
      <HeroCard>
        <p className="text-base font-medium">Valor de publicación recomendado</p>
        <p className="mt-4 font-poppins text-5xl font-bold leading-none sm:text-7xl">{recommended}</p>
        <p className="mt-6 text-sm sm:text-base">{priceNote}</p>
      </HeroCard>

      {testPrice && (
        <SoftCard className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
          <div>
            <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">Valor de prueba</p>
            <p className="mt-3 font-poppins text-4xl font-bold leading-none" style={{ color: ACCENT }}>{testPrice}</p>
            <p className="mt-3 text-sm text-gray-600 sm:text-[0.95rem]">
              {trialDays} días como máximo. Si no hay reserva, pasamos al recomendado.
            </p>
          </div>
          {testNote && <p className="text-sm text-gray-600 sm:text-[0.95rem]">{testNote}</p>}
        </SoftCard>
      )}

      {minPrice && (
        <SoftCard className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">Mínimo para negociar</p>
          <p className="font-poppins text-2xl font-bold leading-none text-ink">{minPrice}</p>
        </SoftCard>
      )}

      {whyPoints.length > 0 && (
        <>
          <SectionTitle>Por qué este valor</SectionTitle>
          <NumberedList items={whyPoints} />
        </>
      )}

      {recommendedNote && (
        <OutlineCard className="text-center">
          <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">{recommendedNote}</p>
        </OutlineCard>
      )}
    </ReportPage>
  )
}
