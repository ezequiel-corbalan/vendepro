import type { AppraisalContext } from '../../types'
import {
  ACCENT, BRAND, HeroCard, LegalStrip, NumberedList, ReportPage, SectionTitle, SoftCard, StatsRow, text, type BlockAttrs,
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
  /** Lo pone el renderer a partir de la portada; no se carga en este bloque. */
  legal_text?: string
}
interface Props { data: NumberedStepsData; appraisal: AppraisalContext; attrs: BlockAttrs }

const valid = (items?: Item[]) => (items ?? []).filter((i) => text(i.title) && text(i.body))

/** ¿Tiene algo para mostrar? (lo usa también block-completeness). */
export function hasNumberedStepsContent(data: NumberedStepsData): boolean {
  return valid(data.steps).length > 0 || valid(data.cards).length > 0
}

/**
 * "Ana Pérez · Corredora matriculada N° 123" va bajo el nombre sólo si el asesor
 * ES Ana Pérez. Con cualquier otro asesor sale entera, junto a los datos de la
 * inmobiliaria: nadie puede aparecer con la matrícula de otra persona.
 */
export function splitCredentials(lines: string[], agentName: string | null) {
  const credentials: string[] = []
  const others: string[] = []
  const name = agentName?.toLowerCase()
  for (const line of lines) {
    const own = !!name && line.toLowerCase().startsWith(name)
    const rest = own ? line.slice(agentName!.length).replace(/^[\s·|,:–-]+/, '') : ''
    if (rest) credentials.push(rest)
    else others.push(line)
  }
  return { credentials, others }
}

/** Página genérica de pasos numerados: tarjetas + pasos + respaldo + contacto. */
export function NumberedStepsBlock({ data, appraisal, attrs }: Props) {
  const cards = valid(data.cards)
  const steps = valid(data.steps)
  if (cards.length === 0 && steps.length === 0) return null

  const stats = (data.stats ?? []).filter((s) => text(s.value) && text(s.label))
  const lines = (data.lines ?? []).filter((l) => text(l))
  const agent = data.show_agent_contact ? appraisal.agent : null

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Cómo seguimos'} subtitle={text(data.subtitle)} appraisal={appraisal}
      footer={data.show_agent_contact && text(data.legal_text) ? <LegalStrip>{data.legal_text}</LegalStrip> : undefined}
    >
      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {cards.map((c) => (
            <SoftCard key={c.title}>
              <p className="text-base font-semibold" style={{ color: BRAND }}>{c.title}</p>
              <p className="mt-1.5 text-sm text-ink sm:text-[0.95rem]">{c.body}</p>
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
        <HeroCard className="!py-4 text-center">
          <p className="text-base font-semibold">{data.highlight}</p>
        </HeroCard>
      )}

      {stats.length > 0 && <HeroCard><StatsRow stats={stats} /></HeroCard>}

      {(text(data.note_title) || text(data.note_body)) && (
        <div className="px-2 sm:px-4">
          {text(data.note_title) && <p className="text-base font-semibold text-ink">{data.note_title}</p>}
          {text(data.note_body) && <p className="mt-1 text-sm text-gray-600 sm:text-[0.95rem]">{data.note_body}</p>}
        </div>
      )}

      {(text(agent?.name) || lines.length > 0) && <ContactCard agent={agent} lines={lines} />}

      {text(data.cta_text) && (
        <p
          className="rounded-full border-2 px-5 py-3.5 text-center text-base font-semibold"
          style={{ borderColor: ACCENT, color: ACCENT }}
        >
          {data.cta_text}
        </p>
      )}

      {data.show_agent_contact && text(appraisal.org?.logo_url) && (
        <img src={appraisal.org!.logo_url!} alt={appraisal.org?.name ?? ''} className="mx-auto h-20 w-auto object-contain" />
      )}
    </ReportPage>
  )
}

/** Foto y datos del asesor, más los renglones institucionales. */
export function ContactCard({ agent, lines }: { agent: AppraisalContext['agent']; lines: string[] }) {
  const { credentials, others } = splitCredentials(lines, text(agent?.name))
  if (!text(agent?.name) && lines.length === 0) return null
  return (
    <div className="flex flex-col items-center gap-6 px-2 sm:flex-row sm:px-4">
      {text(agent?.avatar_url) && (
        <img src={agent!.avatar_url!} alt="" className="h-44 w-44 shrink-0 rounded-full object-cover print:h-52 print:w-52" />
      )}
      <div className="min-w-0 text-center sm:text-left">
        {text(agent?.name) && <p className="text-xl font-semibold uppercase tracking-wide text-ink">{agent!.name}</p>}
        {credentials.map((l) => <p key={l} className="text-sm font-medium text-gray-600">{l}</p>)}
        {text(agent?.phone) && <p className="mt-3 text-xl font-semibold" style={{ color: BRAND }}>{agent!.phone}</p>}
        {text(agent?.email) && <p className="text-base text-gray-600">{agent!.email}</p>}
        {others.length > 0 && (
          <div className="mt-3">
            {others.map((l) => <p key={l} className="text-sm font-medium text-ink">{l}</p>)}
          </div>
        )}
      </div>
    </div>
  )
}
