import type { AppraisalContext } from '../../types'
import { feeAmount, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import {
  BRAND, HeroCard, OutlineCard, ReportPage, SectionTitle, SoftCard, plural, text, type BlockAttrs,
} from './rental-ui'

export interface RentalConditionsData {
  title?: string
  subtitle?: string
  main_fee?: { label: string; pct: number; note?: string }
  other_fees?: Array<{ label: string; pct_text: string; note?: string }>
  contract_title?: string
  contract_rows?: Array<{ label: string; value: string }>
  docs_title?: string
  required_docs?: string[]
  docs_note?: string
}
interface Props { data: RentalConditionsData; appraisal: AppraisalContext; attrs: BlockAttrs }

/** 4.15 → "4,15%" · 5 → "5%" (sin ceros de relleno). */
function pctLabel(n: number): string {
  const decimals = Number.isInteger(n) ? 0 : Number.isInteger(n * 10) ? 1 : 2
  return `${formatNumber(n, decimals)}%`
}

function termLabel(months: number): string {
  return months % 12 === 0 ? plural(months / 12, 'año', 'años') : plural(months, 'mes', 'meses')
}

/** ¿Tiene algo para mostrar? (lo usa también block-completeness). */
export function hasRentalConditions(data: RentalConditionsData): boolean {
  return !!data.main_fee
    || (data.other_fees ?? []).length > 0
    || (data.contract_rows ?? []).length > 0
    || (data.required_docs ?? []).length > 0
}

/** "Condiciones de trabajo": honorarios, contrato propuesto y documentación. */
export function RentalConditionsBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  if (!hasRentalConditions(data) && !(typeof r.fee_pct === 'number' && r.fee_pct > 0)) return null
  const currency = appraisal.currency ?? 'ARS'

  const templateFee = data.main_fee && data.main_fee.pct > 0 && text(data.main_fee.label) ? data.main_fee : null
  // Si la plantilla no trae honorarios pero el asesor cargó el porcentaje en
  // la tasación, se muestra ese (el cálculo es sobre el total del contrato).
  const fee = templateFee
    ?? (typeof r.fee_pct === 'number' && r.fee_pct > 0
      ? { label: 'Honorarios', pct: r.fee_pct, note: 'del total del contrato.' }
      : null)
  // El monto en pesos lo activa el asesor en cada tasación; la cuenta la hace el código.
  const feePct = r.fee_pct ?? fee?.pct
  const amount = r.show_fee_amount === true ? feeAmount(appraisal.prices?.suggested, r.term_months, feePct) : null
  const amountText = amount && r.term_months
    ? `En ${termLabel(r.term_months)} a ${formatMoney(appraisal.prices?.suggested, currency)} son ${formatMoney(amount, currency)}, sin contar ajustes.`
    : null

  const otherFees = (data.other_fees ?? []).filter((f) => text(f.label) && text(f.pct_text))
  const rows = (data.contract_rows ?? []).filter((row) => text(row.label) && text(row.value))
  const docs = (data.required_docs ?? []).filter((d) => text(d))

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Condiciones de trabajo'}
      subtitle={text(data.subtitle)}
      appraisal={appraisal}
    >
      {fee && (
        <HeroCard>
          <p className="text-sm font-semibold">{fee.label}</p>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
            <p className="font-poppins text-5xl font-bold leading-none sm:text-6xl">{pctLabel(feePct ?? fee.pct)}</p>
            <p className="text-sm font-semibold">
              {text(fee.note)}
              {text(fee.note) && amountText ? ' ' : ''}
              {amountText}
            </p>
          </div>
        </HeroCard>
      )}

      {otherFees.length > 0 && (
        <div className={`grid grid-cols-1 gap-4 ${otherFees.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {otherFees.map((f) => (
            <SoftCard key={f.label}>
              <p className="text-sm font-bold text-ink">{f.label}</p>
              <div className="mt-1 flex items-center gap-4">
                <p className="shrink-0 font-poppins text-2xl font-bold leading-none" style={{ color: BRAND }}>{f.pct_text}</p>
                {text(f.note) && <p className="text-xs text-gray-600">{f.note}</p>}
              </div>
            </SoftCard>
          ))}
        </div>
      )}

      {rows.length > 0 && (
        <>
          <SectionTitle>{text(data.contract_title) ?? 'El contrato que proponemos'}</SectionTitle>
          <dl className="px-2">
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-2 gap-4 border-b border-gray-200 py-2 text-sm">
                <dt className="font-semibold text-ink">{row.label}</dt>
                <dd className="font-bold text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}

      {docs.length > 0 && (
        <OutlineCard>
          <h3 className="font-poppins text-base font-bold" style={{ color: BRAND }}>
            {text(data.docs_title) ?? 'Qué necesitamos para empezar'}
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {docs.map((d) => (
              <li key={d} className="flex items-center gap-3 text-sm font-semibold text-ink">
                <span className="h-4 w-4 shrink-0 rounded border-2" style={{ borderColor: BRAND }} />
                <span>{d}</span>
              </li>
            ))}
          </ul>
          {text(data.docs_note) && <p className="mt-4 text-xs text-gray-600">{data.docs_note}</p>}
        </OutlineCard>
      )}
    </ReportPage>
  )
}
