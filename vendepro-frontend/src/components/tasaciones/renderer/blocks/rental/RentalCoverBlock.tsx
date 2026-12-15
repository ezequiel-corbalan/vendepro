import type { AppraisalContext } from '../../types'
import { formatArea } from '@/lib/rental-appraisal-math'
import { ACCENT, BRAND, addressWithUnit, formatDate, plural, text, type BlockAttrs } from './rental-ui'

interface Data {
  title?: string
  subtitle?: string
  cover_image_url?: string | null
  legal_text?: string
}

interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

/** Portada del informe de alquiler (bloque `cover` cuando la tasación es de alquiler). */
export function RentalCoverBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  const area = formatArea(appraisal.total_area)
  const facts = [
    text(appraisal.neighborhood),
    r.rooms ? plural(r.rooms, 'ambiente', 'ambientes') : null,
    area ? `${area} m² totales` : null,
  ].filter(Boolean)

  const date = formatDate(r.appraisal_date) ?? formatDate(appraisal.created_at)
  const agent = appraisal.agent
  const infoCards = [
    text(appraisal.contact_name) ? { label: 'Preparada para', lines: [text(appraisal.contact_name)!] } : null,
    text(agent?.name) ? { label: 'Contacto', lines: [agent!.name, text(agent!.phone)].filter(Boolean) as string[] } : null,
    date ? { label: 'Fecha', lines: [date] } : null,
  ].filter(Boolean) as Array<{ label: string; lines: string[] }>

  const logo = text(appraisal.org?.logo_url)
  const legal = text(data.legal_text)

  return (
    <section {...attrs} className="bg-white">
      <div className="mx-auto max-w-3xl">
        {data.cover_image_url ? (
          <img src={data.cover_image_url} alt="" className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]" />
        ) : (
          <div
            className="aspect-[16/7] w-full"
            style={{ backgroundImage: `linear-gradient(180deg, ${BRAND} 0%, ${ACCENT} 100%)` }}
          />
        )}

        <div className="relative z-10 -mt-8 flex flex-col gap-4 px-4 pb-8 sm:px-8">
          <div className="rounded-3xl px-6 py-7 text-white sm:px-8" style={{ backgroundColor: BRAND }}>
            <h1 className="font-poppins text-3xl font-bold leading-tight sm:text-4xl">
              {text(data.title) ?? 'Tasación de alquiler'}
            </h1>
            <p className="mt-3 text-lg font-semibold sm:text-xl">{addressWithUnit(appraisal)}</p>
            {facts.length > 0 && <p className="mt-1 text-sm opacity-95">{facts.join(' · ')}</p>}
            {text(data.subtitle) && <p className="mt-5 text-sm opacity-95">{data.subtitle}</p>}
          </div>

          {infoCards.length > 0 && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {infoCards.map((c) => (
                <div key={c.label} className="rounded-3xl bg-[#f2f2f2] px-5 py-4">
                  <dt className="text-xs text-gray-600">{c.label}</dt>
                  <dd className="mt-1 text-sm font-bold text-ink">
                    {c.lines.map((l) => <span key={l} className="block">{l}</span>)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {(logo || legal) && (
          <footer className="flex items-center justify-center gap-5 bg-[#f2f2f2] px-6 py-6">
            {logo && <img src={logo} alt={appraisal.org?.name ?? ''} className="h-14 w-auto shrink-0 object-contain" />}
            {legal && <p className="max-w-md text-[11px] leading-snug text-gray-600">{legal}</p>}
          </footer>
        )}
      </div>
    </section>
  )
}
