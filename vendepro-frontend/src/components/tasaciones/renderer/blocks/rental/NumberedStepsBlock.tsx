import type { AppraisalContext } from '../../types'
import {
  ACCENT, BRAND, HeroCard, NumberedList, OutlineCard, ReportPage, SectionTitle, SoftCard, text, type BlockAttrs,
} from './rental-ui'

interface Item { title: string; body: string }
export interface NumberedStepsData {
  title?: string
  subtitle?: string
  cards?: Item[]
  steps_title?: string
  steps?: Item[]
  highlight?: string
  stats?: Array<{ value: string; label: string }>
  note_title?: string
  note_body?: string
  lines?: string[]
  show_agent_contact?: boolean
  cta_text?: string
}
interface Props { data: NumberedStepsData; appraisal: AppraisalContext; attrs: BlockAttrs }

const valid = (items?: Item[]) => (items ?? []).filter((i) => text(i.title) && text(i.body))

/** ¿Tiene algo para mostrar? (lo usa también block-completeness). */
export function hasNumberedStepsContent(data: NumberedStepsData): boolean {
  return valid(data.steps).length > 0 || valid(data.cards).length > 0
}

/** Página genérica de pasos numerados: tarjetas + pasos + respaldo + contacto. */
export function NumberedStepsBlock({ data, appraisal, attrs }: Props) {
  const cards = valid(data.cards)
  const steps = valid(data.steps)
  if (cards.length === 0 && steps.length === 0) return null

  const stats = (data.stats ?? []).filter((s) => text(s.value) && text(s.label))
  const lines = (data.lines ?? []).filter((l) => text(l))
  const agent = data.show_agent_contact ? appraisal.agent : null
  const hasContact = !!text(agent?.name) || lines.length > 0

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo seguimos'} subtitle={text(data.subtitle)} appraisal={appraisal}>
      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {cards.map((c) => (
            <SoftCard key={c.title}>
              <p className="text-sm font-bold" style={{ color: BRAND }}>{c.title}</p>
              <p className="mt-1 text-sm text-gray-600">{c.body}</p>
            </SoftCard>
          ))}
        </div>
      )}

      {steps.length > 0 && (
        <>
          {text(data.steps_title) && <SectionTitle>{data.steps_title}</SectionTitle>}
          <NumberedList items={steps} />
        </>
      )}

      {text(data.highlight) && (
        <OutlineCard className="text-center">
          <p className="text-sm font-bold text-ink">{data.highlight}</p>
        </OutlineCard>
      )}

      {stats.length > 0 && (
        <HeroCard className={`grid grid-cols-1 gap-5 text-center ${stats.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {stats.map((s) => (
            <div key={s.label}>
              <p className="font-poppins text-3xl font-bold leading-none">{s.value}</p>
              <p className="mt-2 text-xs opacity-95">{s.label}</p>
            </div>
          ))}
        </HeroCard>
      )}

      {(text(data.note_title) || text(data.note_body)) && (
        <SoftCard>
          {text(data.note_title) && <p className="text-sm font-bold" style={{ color: BRAND }}>{data.note_title}</p>}
          {text(data.note_body) && <p className="mt-1 text-sm text-gray-600">{data.note_body}</p>}
        </SoftCard>
      )}

      {hasContact && (
        <div className="flex flex-col items-center gap-5 px-2 sm:flex-row">
          {text(agent?.avatar_url) && (
            <img src={agent!.avatar_url!} alt="" className="h-28 w-28 shrink-0 rounded-full object-cover" />
          )}
          <div className="min-w-0 text-center sm:text-left">
            {text(agent?.name) && <p className="text-lg font-semibold uppercase tracking-wide text-ink">{agent!.name}</p>}
            {text(agent?.phone) && <p className="mt-1 text-base font-bold" style={{ color: BRAND }}>{agent!.phone}</p>}
            {text(agent?.email) && <p className="text-sm text-gray-600">{agent!.email}</p>}
            {lines.map((l) => <p key={l} className="mt-1 text-sm font-semibold text-ink">{l}</p>)}
          </div>
        </div>
      )}

      {text(data.cta_text) && (
        <p
          className="rounded-full border-2 px-5 py-3 text-center text-sm font-bold"
          style={{ borderColor: ACCENT, color: ACCENT }}
        >
          {data.cta_text}
        </p>
      )}
    </ReportPage>
  )
}
