import type { AppraisalContext } from '../../types'
import { ACCENT, BRAND, HeroCard, ReportPage, text, type BlockAttrs } from '../rental/rental-ui'

interface Data { title?: string; subtitle?: string; items?: Array<{ title: string; body: string }>; highlight?: string }
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

export const proposalItems = (d: Data) => (d.items ?? []).filter((i) => text(i?.title) && text(i?.body))

// Las dos primeras tarjetas van con los colores de la marca; el resto, neutras.
const TONES = [
  { backgroundColor: BRAND, color: '#fff' }, { backgroundColor: ACCENT, color: '#1f2937' },
  { backgroundColor: '#e5e7eb', color: '#1f2937' }, { backgroundColor: '#374151', color: '#fff' },
]

/** Las condiciones para vender bien, en tarjetas grandes numeradas. */
export function SaleProposalBlock({ data, appraisal, attrs }: Props) {
  const items = proposalItems(data)
  if (items.length === 0) return null
  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo se vende al mejor valor'} subtitle={text(data.subtitle)} appraisal={appraisal}>
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-2 print:gap-5">
        {items.map((it, i) => (
          <li key={i} className="flex flex-col rounded-[28px] px-6 py-6 print:min-h-[21rem] print:px-8 print:py-8" style={TONES[i % TONES.length]}>
            <span className="font-poppins text-5xl font-bold leading-none opacity-60 print:text-7xl" aria-hidden>{i + 1}</span>
            <h3 className="mt-5 font-poppins text-xl font-bold leading-tight print:mt-auto print:text-2xl">{it.title}</h3>
            <p className="mt-2 text-sm sm:text-[0.95rem] print:text-base">{it.body}</p>
          </li>
        ))}
      </ol>
      {text(data.highlight) && (
        <HeroCard className="text-center"><p className="text-base font-semibold">{data.highlight}</p></HeroCard>
      )}
    </ReportPage>
  )
}
