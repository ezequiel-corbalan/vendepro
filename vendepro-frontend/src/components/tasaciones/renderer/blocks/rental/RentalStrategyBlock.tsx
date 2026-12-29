import type { AppraisalContext } from '../../types'
import { formatMoney, reviewDate, vacancyCost } from '@/lib/rental-appraisal-math'
import {
  ACCENT, BRAND, OutlineCard, ReportPage, SectionTitle, formatDate, text, type BlockAttrs,
} from './rental-ui'

interface Signal { when: string; means: string; action: string }
interface Data {
  title?: string
  subtitle?: string
  signals_title?: string
  signals?: Signal[]
  footnote?: string
}
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

/** "Cómo vamos a manejar el precio": plan por etapas + costo de un mes vacío. */
export function RentalStrategyBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  const currency = appraisal.currency ?? 'ARS'
  const recommended = formatMoney(appraisal.prices?.suggested, currency)
  if (!recommended) return null

  const testPrice = formatMoney(appraisal.prices?.test, currency)
  const trialDays = r.trial_days ?? 10
  const reviewDay = r.review_day ?? 30
  const review = formatDate(reviewDate(r.publication_date, reviewDay))

  const stages = [
    testPrice
      ? { range: `Días 1 a ${trialDays}`, label: 'Valor de prueba', value: testPrice, note: 'Medimos consultas y visitas reales.', hero: false }
      : null,
    {
      range: testPrice ? `Días ${trialDays + 1} a ${reviewDay}` : `Días 1 a ${reviewDay}`,
      label: 'Valor recomendado', value: recommended, note: 'El precio que el mercado convalida hoy.', hero: true,
    },
    { range: `Día ${reviewDay}`, label: 'Revisión juntos', value: review ?? 'A definir', note: 'Decidimos con los datos del primer mes.', hero: false },
  ].filter(Boolean) as Array<{ range: string; label: string; value: string; note: string; hero: boolean }>

  const signals = (data.signals ?? []).filter((s) => text(s.when) && text(s.means) && text(s.action))

  const vacancy = vacancyCost({
    rent: appraisal.prices?.suggested,
    expenses: r.expenses,
    services: r.services_monthly,
    taxes: r.taxes_monthly,
  })
  const servicesAndTaxes = (r.services_monthly ?? 0) + (r.taxes_monthly ?? 0)
  const vacancyTotal = vacancy ? formatMoney(vacancy.known, currency) : null

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Cómo vamos a manejar el precio'}
      subtitle={text(data.subtitle) ?? 'Un plan con fechas, para no perder semanas con un valor que no funciona'}
      appraisal={appraisal}
    >
      <div className={`grid grid-cols-1 gap-3 ${stages.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        {stages.map((s) => (
          <div
            key={s.range}
            className={`rounded-[24px] px-5 py-6 ${s.hero ? 'text-white' : 'bg-[#f4f4f4]'}`}
            style={s.hero ? { backgroundColor: BRAND } : undefined}
          >
            <p className="text-sm font-semibold" style={s.hero ? undefined : { color: BRAND }}>{s.range}</p>
            <p className={`mt-2 text-base font-medium ${s.hero ? '' : 'text-ink'}`}>{s.label}</p>
            <p className="mt-4 font-poppins text-2xl font-bold leading-none" style={s.hero ? undefined : { color: ACCENT }}>{s.value}</p>
            <p className={`mt-5 text-sm ${s.hero ? '' : 'text-gray-600'}`}>{s.note}</p>
          </div>
        ))}
      </div>

      {signals.length > 0 && (
        <>
          <SectionTitle>{text(data.signals_title) ?? 'Qué miramos para decidir'}</SectionTitle>
          <div className="px-2 sm:px-4">
            <div className="hidden grid-cols-3 gap-4 border-b border-gray-200 pb-2 text-xs text-gray-600 sm:grid">
              <span>Si pasa esto…</span><span>puede significar…</span><span>y hacemos esto</span>
            </div>
            {signals.map((s) => (
              <div key={s.when} className="grid grid-cols-1 gap-1 border-b border-gray-200 py-3 text-sm sm:text-[0.95rem] sm:leading-snug sm:grid-cols-3 sm:gap-4">
                <p className="font-bold text-ink">{s.when}</p>
                <p className="text-gray-600">{s.means}</p>
                <p className="font-bold" style={{ color: BRAND }}>{s.action}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {vacancy && vacancyTotal && (
        <OutlineCard>
          <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>Lo que cuesta un mes vacío</h3>
          <dl className="mt-3 flex flex-col gap-2 text-sm sm:text-[0.95rem]">
            <Row label="Alquiler que no se cobra" value={recommended} />
            <Row label="Expensas a tu cargo" value={formatMoney(r.expenses, currency) ?? 'Según liquidación'} />
            <Row label="Servicios e impuestos" value={formatMoney(servicesAndTaxes, currency) ?? 'Según consumo'} />
          </dl>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-gray-200 pt-3">
            <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">Cada mes sin inquilino</p>
            {/* Si falta un costo, nunca se presenta la suma parcial como total. */}
            <p className="font-poppins text-xl font-bold" style={{ color: ACCENT }}>
              {vacancy.complete ? vacancyTotal : `Más de ${vacancyTotal}`}
            </p>
          </div>
        </OutlineCard>
      )}

      {text(data.footnote) && <p className="px-2 text-sm text-gray-600 sm:px-4">{data.footnote}</p>}
    </ReportPage>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className="font-semibold text-ink">{label}</dt>
      <dd className="font-bold" style={{ color: ACCENT }}>{value}</dd>
    </div>
  )
}
