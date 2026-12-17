import type { AppraisalContext } from '../../types'
import { formatNumber } from '@/lib/rental-appraisal-math'
import { BRAND, ReportPage, SoftCard, text, type BlockAttrs } from '../rental/rental-ui'

export interface HistoryChart { title: string; unit?: string; points: Array<{ label: string; value: number }> }
export interface SaleHistoryData { title?: string; subtitle?: string; charts?: HistoryChart[]; note?: string; source_label?: string }
interface Props { data: SaleHistoryData; appraisal: AppraisalContext; attrs: BlockAttrs }

const valid = (d: SaleHistoryData) => (d.charts ?? [])
  .map((c) => ({ ...c, points: (c.points ?? []).filter((p) => text(p?.label) && Number.isFinite(p.value)) }))
  .filter((c) => text(c.title) && c.points.length >= 3)
export const hasSaleHistory = (d: SaleHistoryData) => valid(d).length > 0

/** Series históricas del mercado, como líneas simples. */
export function SaleHistoryBlock({ data, appraisal, attrs }: Props) {
  const charts = valid(data)
  if (charts.length === 0) return null
  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'La historia del mercado'} subtitle={text(data.subtitle)} appraisal={appraisal}>
      {charts.map((c) => (
        <SoftCard key={c.title}>
          <h3 className="font-poppins text-lg font-semibold text-ink">{c.title}</h3>
          {text(c.unit) && <p className="text-xs text-gray-600">{c.unit}</p>}
          <LineChart chart={c} />
        </SoftCard>
      ))}
      {text(data.note) && <p className="px-2 text-sm text-gray-600 sm:px-4 sm:text-[0.95rem]">{data.note}</p>}
      {text(data.source_label) && <p className="px-2 text-xs text-gray-600 sm:px-4">{`Fuente: ${data.source_label}.`}</p>}
    </ReportPage>
  )
}

const W = 640, H = 230, L = 46, R = 22, T = 26, B = 30

function niceStep(max: number): number {
  const raw = max / 4, mag = 10 ** Math.floor(Math.log10(raw))
  return ([1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) ?? 10) * mag
}

function LineChart({ chart }: { chart: HistoryChart }) {
  const { points } = chart
  const values = points.map((p) => p.value)
  const step = niceStep(Math.max(...values))
  const top = Math.ceil(Math.max(...values) / step) * step
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - v / top) * (H - T - B)
  const last = points.length - 1
  const max = values.indexOf(Math.max(...values))
  // Sólo se rotulan el primero, el máximo y el último: con todos no se lee ninguno.
  const labeled = [...new Set([0, max, last])]
  const every = Math.ceil(points.length / 8)
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img"
      aria-label={`${chart.title}: de ${formatNumber(values[0])} (${points[0].label}) a ${formatNumber(values[last])} (${points[last].label})`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#d1d5db" strokeWidth={1} />
          <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="#4b5563">{formatNumber(t)}</text>
        </g>
      ))}
      {points.map((p, i) => ((last - i) % every === 0 ? (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="#4b5563">{p.label}</text>
      ) : null))}
      <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: BRAND }} />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.value)} r={labeled.includes(i) ? 5 : 8} stroke={labeled.includes(i) ? '#f4f4f4' : 'none'} strokeWidth={2}
          style={{ fill: labeled.includes(i) ? BRAND : 'transparent' }}>
          <title>{`${p.label}: ${formatNumber(p.value)}`}</title>
        </circle>
      ))}
      {labeled.map((i) => (
        <text key={i} x={x(i)} y={y(values[i]) - 11} fontSize={13} fontWeight={700} fill="#1f2937"
          textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}>{formatNumber(values[i])}</text>
      ))}
    </svg>
  )
}
