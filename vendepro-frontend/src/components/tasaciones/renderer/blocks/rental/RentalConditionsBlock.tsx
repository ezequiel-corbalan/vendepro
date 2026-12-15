import type { AppraisalContext } from '../../types'
import { feeAmount, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import {
  BRAND, CheckItem, HeroCard, OutlineCard, ReportPage, RowsTable, SectionTitle, SoftCard, plural, text, type BlockAttrs,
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
  const showAmount = !!amount && !!r.term_months

  const otherFees = (data.other_fees ?? []).filter((f) => text(f.label) && text(f.pct_text))
  // El ajuste de esta tasación manda sobre el texto fijo de la plantilla: si no,
  // la página del valor y la de condiciones podrían decir cosas distintas.
  const frequency = text(r.adjustment_frequency)
  const index = text(r.adjustment_index)
  const adjustment = frequency && index ? `${frequency} por ${index}` : null
  const rows = (data.contract_rows ?? [])
    .map((row) => (adjustment && /^ajuste/i.test(row.label ?? '') ? { ...row, value: adjustment } : row))
    .filter((row) => text(row.label) && text(row.value))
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
          <p className="text-base font-medium">{fee.label}</p>
          <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
            <p className="font-poppins text-5xl font-bold leading-none sm:text-6xl">{pctLabel(feePct ?? fee.pct)}</p>
            <p className="text-sm font-medium sm:text-base">
              {text(fee.note)}
              {showAmount && (
                <span className="block">
                  En {termLabel(r.term_months!)} a <span className="whitespace-nowrap">{formatMoney(appraisal.prices?.suggested, currency)}</span>
                  {' '}son <span className="whitespace-nowrap">{formatMoney(amount, currency)}</span>, sin contar ajustes.
                </span>
              )}
            </p>
          </div>
        </HeroCard>
      )}

      {otherFees.length > 0 && (
        <div className={`grid grid-cols-1 gap-4 ${otherFees.length > 1 ? 'sm:grid-cols-2' : ''}`}>
          {otherFees.map((f) => (
            <SoftCard key={f.label}>
              <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">{f.label}</p>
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
          <RowsTable rows={rows} />
        </>
      )}

      {docs.length > 0 && (
        <OutlineCard>
          <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>
            {text(data.docs_title) ?? 'Qué necesitamos para empezar'}
          </h3>
          <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
            {docs.map((d) => <CheckItem key={d}>{d}</CheckItem>)}
          </ul>
          {text(data.docs_note) && <p className="mt-4 text-xs text-gray-600">{data.docs_note}</p>}
        </OutlineCard>
      )}
    </ReportPage>
  )
}
