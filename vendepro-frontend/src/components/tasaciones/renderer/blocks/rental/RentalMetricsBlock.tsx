import type { AppraisalContext, BlockOverrides, TemplateBlock } from '../../types'
import { formatNumber, formatPct } from '@/lib/rental-appraisal-math'
import {
  ACCENT, BRAND, HeroCard, OutlineCard, ReportPage, SectionTitle, SoftCard, formatDate, text, type BlockAttrs,
} from './rental-ui'

export interface RentalMetricsData {
  title?: string
  base_count?: number
  base_label?: string
  source_label?: string
  cutoff_date?: string
  median_days?: number
  pct_within_30?: number
  neighborhood?: { name: string; within_30: number; total: number }
  buckets_title?: string
  buckets?: Array<{ label: string; count: number; accent?: boolean }>
  closing_text?: string
}
interface Props { data: RentalMetricsData; appraisal: AppraisalContext; attrs: BlockAttrs }

/** Con menos casos que esto, el dato no se publica (vale también para el barrio). */
export const MIN_METRIC_CASES = 10

function normalize(s: string | null | undefined): string {
  return (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase()
}

/** ¿Hay métricas publicables? (lo usa también block-completeness). */
export function hasRentalMetrics(data: RentalMetricsData): boolean {
  const base = Number(data.base_count) || 0
  if (base < MIN_METRIC_CASES) return false
  return Number(data.median_days) > 0 || Number(data.pct_within_30) > 0
}

/** El dato del barrio sólo aparece si es el barrio de la propiedad y tiene casos suficientes. */
export function neighborhoodMetric(data: RentalMetricsData, appraisal: Pick<AppraisalContext, 'neighborhood'>) {
  const n = data.neighborhood
  if (!n || !text(n.name)) return null
  if (normalize(n.name) !== normalize(appraisal.neighborhood)) return null
  if (!(n.total >= MIN_METRIC_CASES) || n.within_30 > n.total) return null
  return n
}

/** El mismo dato, buscado en los bloques de una plantilla (lo usan el wizard y el editor). */
export function neighborhoodFromBlocks(
  blocks: TemplateBlock[], overrides: BlockOverrides, neighborhood: string | null | undefined,
) {
  const b = blocks.find((x) => x.type === 'rental_metrics')
  if (!b) return null
  const data = { ...(b.data as RentalMetricsData), ...(overrides[b.id] ?? {}) }
  return hasRentalMetrics(data) ? neighborhoodMetric(data, { neighborhood: neighborhood ?? null }) : null
}

/** "Nuestras métricas para alquilar". Siempre sobre las propiedades que se RESERVARON. */
export function RentalMetricsBlock({ data, appraisal, attrs }: Props) {
  if (!hasRentalMetrics(data)) return null

  const cutoff = formatDate(data.cutoff_date)
  const subtitle = [
    `Base: ${formatNumber(data.base_count)} ${text(data.base_label) ?? 'propiedades que llegaron a reserva'}`,
    [text(data.source_label), cutoff ? `al ${cutoff}` : null].filter(Boolean).join(' ') || null,
  ].filter(Boolean).join(' · ')

  const median = Number(data.median_days) > 0 ? formatNumber(data.median_days, Number.isInteger(data.median_days) ? 0 : 1) : null
  const pct = Number(data.pct_within_30) > 0 ? formatPct(data.pct_within_30, 0) : null
  const hood = neighborhoodMetric(data, appraisal)
  const buckets = (data.buckets ?? []).filter((b) => text(b.label) && b.count >= 0)
  const maxCount = Math.max(1, ...buckets.map((b) => b.count))

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Nuestras métricas para alquilar'} subtitle={subtitle} appraisal={appraisal}>
      {median && (
        <HeroCard className="!py-9 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-center">
          <div>
            <p className="font-poppins text-5xl font-bold leading-none sm:text-7xl">{median} días</p>
            <p className="mt-4 text-sm">de publicado a reservado (mediana)</p>
          </div>
          <p className="text-base font-medium">
            La mitad de las propiedades que se reservaron lo hizo en {median} días o menos desde la publicación.
          </p>
        </HeroCard>
      )}

      {(pct || hood) && (
        <div className={`grid grid-cols-1 gap-4 ${pct && hood ? 'sm:grid-cols-2' : ''}`}>
          {pct && (
            <SoftCard className="!py-7 text-center">
              <p className="font-poppins text-5xl font-bold leading-none" style={{ color: BRAND }}>{pct}</p>
              <p className="mt-3 text-sm font-semibold text-ink">de las reservadas lo hizo dentro de los primeros 30 días</p>
            </SoftCard>
          )}
          {hood && (
            <SoftCard className="!py-7 text-center">
              <p className="font-poppins text-5xl font-bold leading-none" style={{ color: BRAND }}>
                {formatNumber(hood.within_30)} de {formatNumber(hood.total)}
              </p>
              <p className="mt-3 text-sm font-semibold text-ink">en {hood.name} se reservaron en 30 días o menos</p>
            </SoftCard>
          )}
        </div>
      )}

      {buckets.length > 0 && (
        <>
          <SectionTitle>{text(data.buckets_title) ?? 'Propiedades reservadas, según cuánto tardaron'}</SectionTitle>
          <ul className="flex flex-col gap-3.5 px-2 sm:px-4">
            {buckets.map((b) => (
              <li key={b.label} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-3 text-sm sm:text-[0.95rem] sm:grid-cols-[9rem_1fr_2rem]">
                <span className="font-semibold text-ink">{b.label}</span>
                <span className="block h-7">
                  <span
                    className="block h-7 rounded-lg"
                    style={{ width: `${Math.max(2, (b.count / maxCount) * 100)}%`, backgroundColor: b.accent ? ACCENT : BRAND }}
                  />
                </span>
                <span className="font-bold text-ink">{formatNumber(b.count)}</span>
              </li>
            ))}
          </ul>
        </>
      )}

      {text(data.closing_text) && (
        <OutlineCard className="text-center">
          <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">{data.closing_text}</p>
        </OutlineCard>
      )}
    </ReportPage>
  )
}
