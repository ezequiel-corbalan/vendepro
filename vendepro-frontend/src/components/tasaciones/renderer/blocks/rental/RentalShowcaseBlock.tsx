import type { AppraisalContext } from '../../types'
import { ACCENT, HeroCard, ReportPage, SectionTitle, StatsRow, text, type BlockAttrs } from './rental-ui'
import { ServicesBand } from './ServicesBand'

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
      {services.length > 0 && <ServicesBand services={services} />}

      {(portalsText || logos.length > 0) && (
        <div>
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <SectionTitle>Dónde la publicamos</SectionTitle>
            {portalsText && <p className="px-2 text-sm text-gray-600 sm:px-4 sm:text-[0.95rem]">{portalsText}</p>}
          </div>
          {logos.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-around gap-6 px-2 sm:px-4">
              {logos.map((url) => <img key={url} src={url} alt="" className="h-14 w-auto max-w-[11rem] object-contain" />)}
            </div>
          )}
        </div>
      )}

      {stats.length > 0 && (
        <HeroCard>
          <h3 className="font-poppins text-lg font-semibold">{text(data.stats_title) ?? 'Nuestra comunidad'}</h3>
          <div className="mt-5"><StatsRow stats={stats} /></div>
          {text(data.stats_note) && <p className="mt-6 text-center text-sm font-semibold sm:text-[0.95rem]">{data.stats_note}</p>}
        </HeroCard>
      )}

      {updates.length > 0 && (
        <>
          <SectionTitle>{text(data.updates_title) ?? 'Cómo te mantenemos al tanto'}</SectionTitle>
          <dl className="flex flex-col gap-5 px-2 sm:px-4">
            {updates.map((u) => (
              <div key={u.title} className="flex gap-5">
                <span className="w-1.5 shrink-0 rounded-full" style={{ backgroundColor: ACCENT }} aria-hidden />
                <div>
                  <dt className="text-base font-semibold text-ink">{u.title}</dt>
                  <dd className="text-sm text-gray-600 sm:text-[0.95rem]">{u.body}</dd>
                </div>
              </div>
            ))}
          </dl>
        </>
      )}

      {text(data.source_note) && <p className="px-2 text-xs text-gray-600 sm:px-4">{data.source_note}</p>}
    </ReportPage>
  )
}
