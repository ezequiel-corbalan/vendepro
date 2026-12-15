import type { AppraisalContext } from '../../types'
import { BRAND, HeroCard, ReportPage, SectionTitle, text, type BlockAttrs } from './rental-ui'

interface Data {
  title?: string
  subtitle?: string
  services?: Array<{ icon?: string; label: string }>
  portals_logos?: string[]
  portals_text?: string
  stats_title?: string
  stats?: Array<{ value: string; label: string }>
  stats_note?: string
  updates_title?: string
  updates?: Array<{ title: string; body: string }>
  source_note?: string
}
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

/** "Así mostramos tu propiedad" (bloque `services_grid` cuando la tasación es de alquiler). */
export function RentalShowcaseBlock({ data, appraisal, attrs }: Props) {
  const services = (data.services ?? []).filter((s) => text(s.label))
  const logos = (data.portals_logos ?? []).filter(Boolean)
  const stats = (data.stats ?? []).filter((s) => text(s.value) && text(s.label))
  const updates = (data.updates ?? []).filter((u) => text(u.title) && text(u.body))
  const portalsText = text(data.portals_text)

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Así mostramos tu propiedad'}
      subtitle={text(data.subtitle)}
      appraisal={appraisal}
    >
      {services.length > 0 && (
        <ul className={`grid grid-cols-2 gap-3 ${services.length % 3 === 0 ? 'sm:grid-cols-3' : services.length % 2 === 0 ? '' : 'sm:grid-cols-3'}`}>
          {services.map((s) => (
            <li
              key={s.label}
              className="flex min-h-16 items-center justify-center rounded-2xl bg-[#f2f2f2] px-3 py-3 text-center text-xs font-bold uppercase tracking-wide text-ink"
            >
              {s.label}
            </li>
          ))}
        </ul>
      )}

      {(portalsText || logos.length > 0) && (
        <>
          <SectionTitle>Dónde la publicamos</SectionTitle>
          <div className="px-2">
            {portalsText && <p className="text-sm text-gray-600">{portalsText}</p>}
            {logos.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-5">
                {logos.map((url) => <img key={url} src={url} alt="" className="h-7 w-auto object-contain" />)}
              </div>
            )}
          </div>
        </>
      )}

      {stats.length > 0 && (
        <>
          <SectionTitle>{text(data.stats_title) ?? 'Nuestra comunidad'}</SectionTitle>
          <HeroCard className={`grid grid-cols-1 gap-5 text-center ${stats.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
            {stats.map((s) => (
              <div key={s.label}>
                <p className="font-poppins text-3xl font-bold leading-none">{s.value}</p>
                <p className="mt-2 text-xs opacity-95">{s.label}</p>
              </div>
            ))}
          </HeroCard>
          {text(data.stats_note) && <p className="px-2 text-sm text-gray-600">{data.stats_note}</p>}
        </>
      )}

      {updates.length > 0 && (
        <>
          <SectionTitle>{text(data.updates_title) ?? 'Cómo te mantenemos al tanto'}</SectionTitle>
          <dl className="flex flex-col gap-3 px-2">
            {updates.map((u) => (
              <div key={u.title}>
                <dt className="text-sm font-bold" style={{ color: BRAND }}>{u.title}</dt>
                <dd className="text-sm text-gray-600">{u.body}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {text(data.source_note) && <p className="px-2 text-[11px] text-gray-600">{data.source_note}</p>}
    </ReportPage>
  )
}
