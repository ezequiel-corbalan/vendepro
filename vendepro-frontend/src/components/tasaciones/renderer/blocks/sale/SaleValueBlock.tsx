import type { AppraisalContext } from '../../types'
import { formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import { positionText, saleMarket, salePerM2, saleWhyPoints } from '@/lib/sale-report'
import { ACCENT, BRAND, HeroCard, NumberedList, ReportPage, SectionTitle, SoftCard, text, type BlockAttrs } from '../rental/rental-ui'
import { MarketPosition } from './MarketPosition'

interface Data { title?: string; subtitle?: string; trial_days?: number; close_days?: number }
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

/** El valor sugerido, el plan de precio y dónde queda frente al mercado. */
export function SaleValueBlock({ data, appraisal, attrs }: Props) {
  const p = appraisal.prices
  const suggested = formatMoney(p?.suggested, 'USD')
  if (!suggested) return null
  const market = saleMarket(appraisal)
  const test = formatMoney(p?.test, 'USD')
  const close = formatMoney(p?.expected_close, 'USD')
  const perM2 = (v: number | null | undefined) => {
    const n = formatNumber(salePerM2(v, market.area))
    return n ? `USD ${n} por m²` : null
  }
  const area = formatArea(market.area)
  const subtitle = text(data.subtitle) ?? [appraisal.property_address, text(appraisal.neighborhood)].filter(Boolean).join(' · ')
  const chart = market.ownPerM2 !== null && market.publishedPerM2.length + market.soldPerM2.length >= 3
  // Con el gráfico a la vista, la frase de ubicación va debajo de él.
  const points = saleWhyPoints(appraisal, market).filter((w) => !chart || w.title !== 'Dónde queda tu propiedad')

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cuánto vale tu propiedad'} subtitle={subtitle} appraisal={appraisal}>
      <HeroCard className="print:!py-5">
        <p className="text-base font-medium">Valor de publicación sugerido</p>
        <p className="mt-4 whitespace-nowrap font-poppins text-[min(9vw,3rem)] font-bold leading-none sm:text-7xl print:mt-3 print:text-6xl">{suggested}</p>
        {perM2(p?.suggested) && (
          <p className="mt-6 text-sm sm:text-base print:mt-4">{`${perM2(p?.suggested)}${area ? ` · ${area} m² ponderados` : ''}`}</p>
        )}
      </HeroCard>

      {(test || close) && (
        <div className={`grid grid-cols-1 gap-3 ${test && close ? 'sm:grid-cols-2 sm:gap-5' : ''}`}>
          {test && (
            <PriceCard label="Valor de prueba" value={test} perM2={perM2(p?.test)}
              note={data.trial_days
                ? `Hasta ${data.trial_days} días. Si no hay propuestas, pasamos al sugerido.`
                : 'Para medir el interés al salir al mercado.'} />
          )}
          {close && (
            <PriceCard label="Cierre esperado" value={close} perM2={perM2(p?.expected_close)}
              note={data.close_days ? `Lo que estimamos firmar dentro de los ${data.close_days} días.` : 'Lo que estimamos al firmar la operación.'} />
          )}
        </div>
      )}

      {chart && (
        <SoftCard className="print:!py-4">
          <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>Cómo se ubica en el mercado</h3>
          <div className="mt-3"><MarketPosition market={market} compact /></div>
          {positionText(market) && <p className="mt-3 text-sm font-medium text-ink sm:text-[0.95rem]">{positionText(market)}</p>}
        </SoftCard>
      )}

      {points.length > 0 && (<><SectionTitle>Por qué este valor</SectionTitle><NumberedList items={points} /></>)}
    </ReportPage>
  )
}

function PriceCard({ label, value, perM2, note }: { label: string; value: string; perM2: string | null; note: string }) {
  return (
    <SoftCard className="print:!py-4">
      <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">{label}</p>
      <p className="mt-2 font-poppins text-3xl font-bold leading-none sm:text-4xl" style={{ color: ACCENT }}>{value}</p>
      {perM2 && <p className="mt-2 text-sm font-semibold text-ink">{perM2}</p>}
      <p className="mt-2 text-sm text-gray-600">{note}</p>
    </SoftCard>
  )
}
