import type { AppraisalContext } from '../../types'
import { formatNumber } from '@/lib/rental-appraisal-math'
import {
  BRAND, CheckItem, HeroCard, LegalStrip, OutlineCard, ReportPage, StatsRow, text, type BlockAttrs,
} from '../rental/rental-ui'
import { ContactCard } from '../rental/NumberedStepsBlock'

export interface SaleConditionsData {
  title?: string
  subtitle?: string
  honorarios_pct?: number | null
  exclusividad_dias?: number | null
  fee_note?: string
  docs_title?: string
  required_docs?: string[]
  extras?: string[]
  lines?: string[]
  show_agent_contact?: boolean
  legal_text?: string
}
interface Props { data: SaleConditionsData; appraisal: AppraisalContext; attrs: BlockAttrs }

const list = (v?: string[]) => (v ?? []).filter((s) => text(s))
export const hasSaleConditions = (d: SaleConditionsData) =>
  Number(d.honorarios_pct) > 0 || Number(d.exclusividad_dias) > 0 || list(d.required_docs).length > 0 || list(d.extras).length > 0

/** Honorarios, documentación y contacto. Sin porcentaje cargado, no se inventa uno. */
export function SaleConditionsBlock({ data, appraisal, attrs }: Props) {
  if (!hasSaleConditions(data)) return null
  const pct = Number(data.honorarios_pct) > 0 ? Number(data.honorarios_pct) : null
  const days = Number(data.exclusividad_dias) > 0 ? Number(data.exclusividad_dias) : null
  const stats = [
    pct ? { value: `${formatNumber(pct, Number.isInteger(pct) ? 0 : 1)}%`, label: 'Honorarios, sólo si se vende' } : null,
    days ? { value: `${formatNumber(days)} días`, label: 'Trabajamos en exclusiva' } : null,
  ].filter(Boolean) as Array<{ value: string; label: string }>
  const docs = list(data.required_docs), extras = list(data.extras)
  const legal = text(data.legal_text)
  const agent = data.show_agent_contact ? appraisal.agent : null
  const lines = list(data.lines)

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo trabajamos'} subtitle={text(data.subtitle)} appraisal={appraisal}
      footer={legal ? <LegalStrip>{legal}</LegalStrip> : undefined}>
      {stats.length > 0 && <HeroCard><StatsRow stats={stats} /></HeroCard>}
      {text(data.fee_note) && <p className="px-2 text-sm text-gray-600 sm:px-4 sm:text-[0.95rem]">{data.fee_note}</p>}
      {extras.length > 0 && (
        <ul className="flex flex-col gap-2 px-2 sm:px-4">
          {extras.map((e) => <li key={e} className="text-sm font-medium text-ink sm:text-[0.95rem]">{e}</li>)}
        </ul>
      )}
      {docs.length > 0 && (
        <OutlineCard>
          <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>{text(data.docs_title) ?? 'Qué necesitamos para empezar'}</h3>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">{docs.map((d) => <CheckItem key={d}>{d}</CheckItem>)}</ul>
        </OutlineCard>
      )}
      {(text(agent?.name) || lines.length > 0) && <ContactCard agent={agent} lines={lines} />}
      {data.show_agent_contact && text(appraisal.org?.logo_url) && (
        <img src={appraisal.org!.logo_url!} alt={appraisal.org?.name ?? ''} className="mx-auto h-20 w-auto object-contain" />
      )}
    </ReportPage>
  )
}
