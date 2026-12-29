import { Home } from 'lucide-react'
import type { AppraisalContext } from '../../types'
import { formatNumber, formatPct } from '@/lib/rental-appraisal-math'
import { BRAND, OutlineCard, ReportPage, SectionTitle, SoftCard, text, type BlockAttrs } from '../rental/rental-ui'

export interface SaleMarketData {
  title?: string
  subtitle?: string
  published_count?: number
  sold_count?: number
  /** Ej.: "septiembre de 2026". */
  sold_period?: string
  quality_title?: string
  quality?: Array<{ label: string; pct: number }>
  note?: string
  source_label?: string
}
interface Props { data: SaleMarketData; appraisal: AppraisalContext; attrs: BlockAttrs }

const bars = (d: SaleMarketData) => (d.quality ?? []).filter((q) => text(q?.label) && Number(q.pct) > 0 && Number(q.pct) <= 100)

/** Publicadas contra vendidas. Las dos cuentas las hace el código. */
export function marketRatio(d: SaleMarketData): { pct: number; oneIn: number } | null {
  const pub = Number(d.published_count), sold = Number(d.sold_count)
  if (!(pub > 0) || !(sold > 0) || sold > pub) return null
  return { pct: (sold / pub) * 100, oneIn: Math.round(pub / sold) }
}
export const hasSaleMarket = (d: SaleMarketData) => marketRatio(d) !== null || bars(d).length > 0

export function SaleMarketBlock({ data, appraisal, attrs }: Props) {
  const ratio = marketRatio(data)
  const quality = bars(data)
  if (!ratio && quality.length === 0) return null
  const drawable = ratio && ratio.oneIn >= 2 && ratio.oneIn <= 40
  const perRow = drawable ? (ratio.oneIn <= 10 ? ratio.oneIn : Math.ceil(ratio.oneIn / 2)) : 1

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo está el mercado'} subtitle={text(data.subtitle)} appraisal={appraisal}>
      {ratio && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
            <SoftCard>
              <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">Propiedades en venta</p>
              <p className="mt-2 font-poppins text-4xl font-bold leading-none text-ink">{formatNumber(data.published_count)}</p>
            </SoftCard>
            <SoftCard>
              <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">
                {`Propiedades vendidas${text(data.sold_period) ? ` (${data.sold_period})` : ''}`}
              </p>
              <p className="mt-2 font-poppins text-4xl font-bold leading-none text-ink">{formatNumber(data.sold_count)}</p>
            </SoftCard>
          </div>
          <div className="rounded-[28px] border-2 px-6 py-7 text-center sm:px-9" style={{ borderColor: BRAND }}>
            {drawable ? (
              <>
                <p className="font-poppins text-2xl font-bold text-ink sm:text-3xl">
                  De cada {ratio.oneIn} avisos, <span style={{ color: BRAND }}>se vende uno</span>
                </p>
                <div className="mx-auto mt-6 grid max-w-xl justify-items-center gap-y-4" style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 1fr))` }} aria-hidden>
                  {Array.from({ length: ratio.oneIn }, (_, i) => (
                    <Home key={i} className="h-9 w-9" strokeWidth={1.5}
                      style={i === 0 ? { color: BRAND, fill: BRAND, stroke: BRAND } : { color: '#9ca3af' }} />
                  ))}
                </div>
                <p className="mt-6 text-sm text-gray-600 sm:text-[0.95rem]">{`Es el ${formatPct(ratio.pct)} de lo publicado.`}</p>
              </>
            ) : (
              <p className="font-poppins text-2xl font-bold text-ink sm:text-3xl">{`Se vende el ${formatPct(ratio.pct)} de lo publicado`}</p>
            )}
          </div>
        </>
      )}

      {quality.length > 0 && (
        <>
          <SectionTitle>{text(data.quality_title) ?? 'Cuántos avisos están completos'}</SectionTitle>
          <dl className="flex flex-col gap-4 px-2 sm:px-4">
            {quality.map((q) => (
              <div key={q.label} className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-4 text-sm sm:text-[0.95rem]">
                <dt className="font-medium text-ink">{q.label}</dt>
                <dd className="contents">
                  <span className="h-3 overflow-hidden rounded-full bg-gray-200" aria-hidden>
                    <span className="block h-full rounded-full" style={{ width: `${q.pct}%`, backgroundColor: BRAND }} />
                  </span>
                  <span className="text-right font-semibold text-ink">{formatPct(q.pct, Number.isInteger(q.pct) ? 0 : 1)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {text(data.note) && <OutlineCard><p className="text-sm font-medium text-ink sm:text-[0.95rem]">{data.note}</p></OutlineCard>}
      {text(data.source_label) && <p className="px-2 text-xs text-gray-600 sm:px-4">{`Fuente: ${data.source_label}.`}</p>}
    </ReportPage>
  )
}
