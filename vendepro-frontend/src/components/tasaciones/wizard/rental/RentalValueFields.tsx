'use client'
import { Checkbox } from '@/components/ui/Choice'
import { Heading, Text } from '@/components/ui/Typography'
import { Field, Select } from '@/components/ui/Input'
import { feeAmount, formatMoney, vacancyCost } from '@/lib/rental-appraisal-math'
import type { AppraisalCurrency, AppraisalRentalData } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'
import { NumField, TextField, AreaField, LinesField } from './fields'

interface Props {
  details: WizardState['details']
  rental: AppraisalRentalData
  currency: AppraisalCurrency
  onPatchDetails: (patch: Partial<WizardState['details']>) => void
  onPatchRental: (patch: Partial<AppraisalRentalData>) => void
  onSetCurrency?: (c: AppraisalCurrency) => void
  /** Panel angosto del editor: como mucho dos columnas. */
  compact?: boolean
}

const WHY_SLOTS = [0, 1, 2]

/** Valores, plan de precio y condiciones de una tasación de alquiler. */
export function RentalValueFields({ details, rental, currency, onPatchDetails, onPatchRental, onSetCurrency, compact }: Props) {
  const G4 = compact ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'
  const G3 = compact ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-4 md:grid-cols-3'
  const why = rental.why_points ?? []
  const setWhy = (i: number, key: 'title' | 'body', value: string | undefined) => {
    const next = WHY_SLOTS.map((n) => ({ title: why[n]?.title ?? '', body: why[n]?.body ?? '' }))
    next[i] = { ...next[i], [key]: value ?? '' }
    const filled = next.filter((p) => p.title.trim() || p.body.trim())
    onPatchRental({ why_points: filled.length ? filled : undefined })
  }

  // Las cuentas las hace el sistema; acá se muestran para que el asesor vea
  // lo que va a salir en el informe.
  const fee = feeAmount(details.suggested_price, rental.term_months, rental.fee_pct)
  const vacancy = vacancyCost({
    rent: details.suggested_price,
    expenses: rental.expenses,
    services: rental.services_monthly,
    taxes: rental.taxes_monthly,
  })
  const symbol = currency === 'ARS' ? '$' : 'USD'

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <Heading level={4}>Valores</Heading>
        <div className={G4}>
          {onSetCurrency && (
            <Field label="Moneda">
              <Select value={currency} onChange={(e) => onSetCurrency(e.target.value as AppraisalCurrency)}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Select>
            </Field>
          )}
          <NumField
            label={`Valor recomendado (${symbol})`} hint="Por mes, sin expensas."
            value={details.suggested_price} onChange={(v) => onPatchDetails({ suggested_price: v ?? null })}
          />
          <NumField
            label={`Valor de prueba (${symbol})`} hint="Opcional. Con el que se sale a publicar."
            value={details.test_price} onChange={(v) => onPatchDetails({ test_price: v ?? null })}
          />
          <NumField
            label={`Mínimo para negociar (${symbol})`}
            value={rental.min_price} onChange={(min_price) => onPatchRental({ min_price })}
          />
        </div>
        <Checkbox
          checked={rental.show_min_price === true}
          onChange={(show_min_price) => onPatchRental({ show_min_price })}
          label="Mostrar el mínimo para negociar en el informe"
        />
      </section>

      <section className="space-y-4">
        <div>
          <Heading level={4}>Por qué este valor</Heading>
          <Text size="sm" tone="muted">Hasta tres motivos, con tus palabras. Los que dejes vacíos no salen.</Text>
        </div>
        <div className={G3}>
          {WHY_SLOTS.map((i) => (
            <div key={i} className="space-y-2">
              <TextField label={`Motivo ${i + 1}`} placeholder="Ej.: Los comparables" value={why[i]?.title} onChange={(v) => setWhy(i, 'title', v)} />
              <AreaField label="Explicación" rows={3} value={why[i]?.body} onChange={(v) => setWhy(i, 'body', v)} />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <Heading level={4}>La propiedad</Heading>
        <div className={G3}>
          <AreaField label="A favor" hint="Uno por renglón." value={details.strengths} onChange={(v) => onPatchDetails({ strengths: v ?? null })} />
          <AreaField label="A tener en cuenta" hint="Uno por renglón." value={details.weaknesses} onChange={(v) => onPatchDetails({ weaknesses: v ?? null })} />
          <LinesField label="Antes de publicar" value={rental.pre_publication_tasks} onChange={(pre_publication_tasks) => onPatchRental({ pre_publication_tasks })} />
        </div>
      </section>

      <section className="space-y-4">
        <Heading level={4}>Plan de precio</Heading>
        <div className={G4}>
          <NumField label="Días con el valor de prueba" placeholder="10" value={rental.trial_days} onChange={(trial_days) => onPatchRental({ trial_days })} />
          <NumField label="Día de revisión" placeholder="30" value={rental.review_day} onChange={(review_day) => onPatchRental({ review_day })} />
          <TextField
            label="Fecha de publicación" type="date" hint="Si la cargás, el informe muestra la fecha de revisión."
            value={rental.publication_date} onChange={(publication_date) => onPatchRental({ publication_date })}
          />
          <TextField label="Fecha de la tasación" type="date" value={rental.appraisal_date} onChange={(appraisal_date) => onPatchRental({ appraisal_date })} />
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <Heading level={4}>Lo que cuesta un mes vacío</Heading>
          <Text size="sm" tone="muted">
            Sin estos datos el informe dice &ldquo;Más de&rdquo; el valor del alquiler, sin inventar un total.
          </Text>
        </div>
        <div className={G4}>
          <NumField label="Expensas ($ por mes)" value={rental.expenses} onChange={(expenses) => onPatchRental({ expenses })} />
          <NumField label="Servicios ($ por mes)" value={rental.services_monthly} onChange={(services_monthly) => onPatchRental({ services_monthly })} />
          <NumField label="Impuestos ($ por mes)" value={rental.taxes_monthly} onChange={(taxes_monthly) => onPatchRental({ taxes_monthly })} />
          <div className="flex flex-col justify-end">
            <Text size="xs" tone="muted">Cada mes sin inquilino</Text>
            <Text size="base" weight="semibold" tone="primary">
              {vacancy && formatMoney(vacancy.known, currency)
                ? `${vacancy.complete ? '' : 'Más de '}${formatMoney(vacancy.known, currency)}`
                : 'Cargá el valor recomendado'}
            </Text>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <Heading level={4}>Contrato y honorarios</Heading>
        <div className={G4}>
          <TextField label="Índice de ajuste" placeholder="IPC" value={rental.adjustment_index} onChange={(adjustment_index) => onPatchRental({ adjustment_index })} />
          <TextField label="Frecuencia del ajuste" placeholder="Trimestral" value={rental.adjustment_frequency} onChange={(adjustment_frequency) => onPatchRental({ adjustment_frequency })} />
          <NumField label="Plazo (meses)" placeholder="24" value={rental.term_months} onChange={(term_months) => onPatchRental({ term_months })} />
          <NumField label="Honorarios (%)" step="0.01" hint="Sobre el total del contrato." value={rental.fee_pct} onChange={(fee_pct) => onPatchRental({ fee_pct })} />
        </div>
        <Checkbox
          checked={rental.show_fee_amount === true}
          onChange={(show_fee_amount) => onPatchRental({ show_fee_amount })}
          label={
            fee !== null && formatMoney(fee, currency)
              ? `Mostrar los honorarios en plata en el informe (${formatMoney(fee, currency)})`
              : 'Mostrar los honorarios en plata en el informe'
          }
        />
      </section>
    </div>
  )
}
