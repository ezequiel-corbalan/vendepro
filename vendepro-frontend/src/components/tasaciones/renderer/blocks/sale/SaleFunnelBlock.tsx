import type { AppraisalContext } from '../../types'
import { formatNumber } from '@/lib/rental-appraisal-math'
import { ACCENT, BRAND, HeroCard, ReportPage, SectionTitle, text, type BlockAttrs } from '../rental/rental-ui'

export interface SaleFunnelData {
  title?: string
  subtitle?: string
  funnel?: Array<{ label: string; value: number }>
  ranges_title?: string
  ranges?: Array<{ label: string; from: number; to: number }>
  body?: string
  highlight?: string
}
interface Props { data: SaleFunnelData; appraisal: AppraisalContext; attrs: BlockAttrs }

const steps = (d: SaleFunnelData) => (d.funnel ?? []).filter((s) => text(s?.label) && Number(s.value) > 0)
const ranges = (d: SaleFunnelData) => (d.ranges ?? []).filter((r) => text(r?.label) && Number(r.to) > Number(r.from))
export const hasSaleFunnel = (d: SaleFunnelData) => steps(d).length > 0 || ranges(d).length > 0

const TONES = [
  { backgroundColor: ACCENT, color: '#1f2937' }, { backgroundColor: '#d1d5db', color: '#1f2937' },
  { backgroundColor: '#6b7280', color: '#fff' }, { backgroundColor: BRAND, color: '#fff' },
]

/** Cómo se mide un aviso: zonas según las vistas y el camino hasta la propuesta. */
export function SaleFunnelBlock({ data, appraisal, attrs }: Props) {
  const funnel = steps(data), zones = ranges(data)
  if (funnel.length === 0 && zones.length === 0) return null
  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo medimos si el precio funciona'} subtitle={text(data.subtitle)} appraisal={appraisal}>
      {text(data.body) && <p className="px-2 text-sm text-gray-600 sm:px-4 sm:text-[0.95rem]">{data.body}</p>}
      {zones.length > 0 && (
        <>
          <SectionTitle>{text(data.ranges_title) ?? 'Vistas por día del aviso'}</SectionTitle>
          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as string]: zones.length }}>
            {zones.map((z, i) => {
              const first = i === 0 && z.from <= 0, last = i === zones.length - 1
              return (
                <li key={i}>
                  <p className="rounded-2xl px-4 py-5 text-center font-poppins text-2xl font-bold"
                    style={last ? TONES[3] : TONES[Math.min(i, 2)]}>
                    {first ? `Menos de ${formatNumber(z.to)}` : last ? `Más de ${formatNumber(z.from)}` : `${formatNumber(z.from)} a ${formatNumber(z.to)}`}
                  </p>
                  <p className="mt-2 text-center text-sm font-medium text-ink">{z.label}</p>
                </li>
              )
            })}
          </ol>
        </>
      )}
      {funnel.length > 0 && (
        <>
          <SectionTitle>De la vista a la propuesta</SectionTitle>
          {/* El ancho es ilustrativo: cada etapa mide algo distinto. */}
          <ol className="flex flex-col items-center gap-2">
            {funnel.map((s, i) => (
              <li key={i} className="flex items-center justify-between gap-4 rounded-2xl px-6 py-4 text-white"
                style={{ width: `${100 - (i * 48) / Math.max(1, funnel.length - 1)}%`, backgroundColor: BRAND }}>
                <span className="text-sm font-medium sm:text-base">{s.label}</span>
                <span className="font-poppins text-2xl font-bold leading-none">{formatNumber(s.value)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      {text(data.highlight) && <HeroCard className="text-center"><p className="text-base font-semibold">{data.highlight}</p></HeroCard>}
    </ReportPage>
  )
}
