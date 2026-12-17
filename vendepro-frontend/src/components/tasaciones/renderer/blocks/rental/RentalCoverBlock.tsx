import type { AppraisalContext } from '../../types'
import { formatArea } from '@/lib/rental-appraisal-math'
import { autoContactName } from '@/lib/rental-appraisal-texts'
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
  const contactName = text(appraisal.contact_name) ?? autoContactName(appraisal.property_address)
  const infoCards = [
    contactName ? { label: 'Preparada para', lines: [contactName] } : null,
    text(agent?.name) ? { label: 'Contacto', lines: [agent!.name, text(agent!.phone)].filter(Boolean) as string[] } : null,
    date ? { label: 'Fecha', lines: [date] } : null,
  ].filter(Boolean) as Array<{ label: string; lines: string[] }>

  const logo = text(appraisal.org?.logo_url)
  const legal = text(data.legal_text)

  return (
    <section {...attrs} data-rental-page="true" className="bg-white">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col print:max-w-none">
        {data.cover_image_url ? (
          <img src={data.cover_image_url} alt="" className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]" />
        ) : (
          <div
            className="aspect-[16/7] w-full print:aspect-[16/10]"
            style={{ backgroundImage: `linear-gradient(180deg, ${BRAND} 0%, ${ACCENT} 100%)` }}
          />
        )}

        <div className="relative z-10 -mt-8 flex flex-col gap-5 px-4 pb-8 sm:px-12 print:gap-9">
          <div className="rounded-[28px] px-6 py-8 text-white sm:px-10 sm:py-10" style={{ backgroundColor: BRAND }}>
            <h1 className="font-poppins text-3xl font-bold leading-tight sm:text-5xl">
              {text(data.title) ?? (appraisal.operation_type === 'alquiler' ? 'Tasación de alquiler' : 'Tasación')}
            </h1>
            <p className="mt-5 text-lg font-medium sm:text-2xl">{addressWithUnit(appraisal)}</p>
            {facts.length > 0 && <p className="mt-2 text-sm sm:text-base">{facts.join(' · ')}</p>}
            {text(data.subtitle) && <p className="mt-7 text-sm sm:text-base">{data.subtitle}</p>}
          </div>

          {infoCards.length > 0 && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-6">
              {infoCards.map((c) => (
                <div key={c.label} className="rounded-[24px] bg-[#f4f4f4] px-5 py-5">
                  <dt className="text-sm text-gray-600">{c.label}</dt>
                  <dd className="mt-1 text-sm font-semibold text-ink sm:text-[0.95rem]">
                    {c.lines.map((l) => <span key={l} className="block">{l}</span>)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        {(logo || legal) && (
          <footer className="mt-auto flex items-center justify-center gap-8 bg-[#ebebeb] px-6 py-7">
            {logo && <img src={logo} alt={appraisal.org?.name ?? ''} className="h-24 w-auto shrink-0 object-contain" />}
            {legal && <p className="max-w-md text-[11px] leading-snug text-gray-600">{legal}</p>}
          </footer>
        )}
      </div>
    </section>
  )
}
