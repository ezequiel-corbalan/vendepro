'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Choice'
import { Heading, Text } from '@/components/ui/Typography'
import { Field, Select } from '@/components/ui/Input'
import { feeAmount, formatMoney, formatNumber, formatPct, summarizeRentalMarket, vacancyCost } from '@/lib/rental-appraisal-math'
import {
  autoComparablesReading, autoComparablesSource, autoWhyPoints, suggestRecommendedPrice, suggestTestPrice, type RentalTextInput,
} from '@/lib/rental-appraisal-texts'
import type { AppraisalCurrency, AppraisalRentalData } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'
import { priceError } from '@/lib/appraisal-validation'
import { NumField, TextField, AreaField, AutoText, LinesField, MoreFields } from './fields'

interface Props {
  details: WizardState['details']
  rental: AppraisalRentalData
  currency: AppraisalCurrency
  /** Los mismos datos que usa el informe para armar sus textos. */
  textInput: RentalTextInput
  onPatchDetails: (patch: Partial<WizardState['details']>) => void
  onPatchRental: (patch: Partial<AppraisalRentalData>) => void
  onSetCurrency?: (c: AppraisalCurrency) => void
  /** Panel angosto del editor: como mucho dos columnas. */
  compact?: boolean
  /** Ayuda para completar "A favor" y "A tener en cuenta". */
  swotTools?: React.ReactNode
}

const WHY_SLOTS = [0, 1, 2]

/** Valores, plan de precio y condiciones de una tasación de alquiler. */
export function RentalValueFields({
  details, rental, currency, textInput, onPatchDetails, onPatchRental, onSetCurrency, compact, swotTools,
}: Props) {
  const G4 = compact ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'
  const G3 = compact ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-4 md:grid-cols-3'
  const G2 = 'grid grid-cols-1 gap-4 md:grid-cols-2'

  // Los textos salen solos; estos dos estados dicen si el asesor escribe el suyo.
  const [ownWhy, setOwnWhy] = useState((rental.why_points ?? []).length > 0)
  const [ownReading, setOwnReading] = useState(!!rental.comparables_reading)
  const why = rental.why_points ?? []
  const autoWhy = autoWhyPoints(textInput)
  const autoReading = autoComparablesReading(textInput)
  const setWhy = (i: number, key: 'title' | 'body', value: string | undefined) => {
    const next = WHY_SLOTS.map((n) => ({ title: why[n]?.title ?? '', body: why[n]?.body ?? '' }))
    next[i] = { ...next[i], [key]: value ?? '' }
    const filled = next.filter((p) => p.title.trim() || p.body.trim())
    onPatchRental({ why_points: filled.length ? filled : undefined })
  }

  // Las cuentas las hace el sistema; acá se muestran para que el asesor vea
  // lo que va a salir en el informe.
  const market = summarizeRentalMarket({
    recommendedPrice: details.suggested_price, testPrice: details.test_price, coveredArea: textInput.covered_area, currency,
    comparables: textInput.comparables.map((c) => ({ price: c.price, covered_area: c.covered_area, currency: c.currency })),
  })
  const suggestedValue = suggestRecommendedPrice(market.avgPerM2, textInput.covered_area, currency)
  const suggestedTest = suggestTestPrice(market.avgPrice, currency)
  const fee = feeAmount(details.suggested_price, rental.term_months, rental.fee_pct)
  const feeText = formatMoney(fee, currency)
  const vacancy = vacancyCost({
    rent: details.suggested_price, expenses: rental.expenses, services: rental.services_monthly, taxes: rental.taxes_monthly,
  })
  const vacancyText = vacancy ? formatMoney(vacancy.known, currency) : null
  const symbol = currency === 'ARS' ? '$' : 'USD'
  const diff = market.recommended
  const marketHint = !diff
    ? 'Por mes, sin expensas.'
    : diff.tone === 'in_line'
      ? 'En línea con el promedio de los avisos.'
      : `${formatPct(diff.diffPct)} por ${diff.tone === 'below' ? 'debajo' : 'encima'} del promedio de los avisos.`
  const frequency = rental.adjustment_frequency
  const planSummary = [
    `${rental.trial_days ?? 10} días de prueba`,
    `revisión al día ${rental.review_day ?? 30}`,
    frequency && rental.adjustment_index ? `ajuste ${frequency.toLowerCase()} por ${rental.adjustment_index}` : null,
    rental.term_months ? `${rental.term_months} meses` : null,
    rental.fee_pct ? `honorarios ${formatNumber(rental.fee_pct, Number.isInteger(rental.fee_pct) ? 0 : 2)}%${feeText ? ` (${feeText})` : ''}` : null,
  ].filter(Boolean).join(' · ')

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <Heading level={4}>Valores</Heading>
        <div className={G3}>
          {onSetCurrency && (
            <Field label="Moneda">
              <Select value={currency} onChange={(e) => onSetCurrency(e.target.value as AppraisalCurrency)}>
                <option value="ARS">Pesos</option>
                <option value="USD">Dólares</option>
              </Select>
            </Field>
          )}
          <NumField
            label={`Valor recomendado (${symbol})`} hint={marketHint} error={priceError(details.suggested_price)}
            value={details.suggested_price} onChange={(v) => onPatchDetails({ suggested_price: v ?? null })}
          />
          <NumField
            label={`Valor de prueba (${symbol})`} hint="Opcional. Con el que se sale a publicar." error={priceError(details.test_price)}
            value={details.test_price} onChange={(v) => onPatchDetails({ test_price: v ?? null })}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestedValue !== null && suggestedValue !== details.suggested_price && (
            <Button variant="outline" size="sm" onClick={() => onPatchDetails({ suggested_price: suggestedValue })}>
              {`Recomendar según el valor por m²: ${formatMoney(suggestedValue, currency)}`}
            </Button>
          )}
          {suggestedTest !== null && suggestedTest !== details.test_price && (
            <Button variant="outline" size="sm" onClick={() => onPatchDetails({ test_price: suggestedTest })}>
              {`Probar con el promedio de los avisos: ${formatMoney(suggestedTest, currency)}`}
            </Button>
          )}
        </div>
      </section>

      <section className="space-y-4">
        <Heading level={4}>La propiedad</Heading>
        {swotTools}
        <div className={G2}>
          <AreaField
            label="A favor" hint="Uno por renglón." placeholder={'Categoría del edificio\nDos baños'}
            value={details.strengths} onChange={(v) => onPatchDetails({ strengths: v ?? null })}
          />
          <AreaField
            label="A tener en cuenta" hint="Uno por renglón."
            value={details.weaknesses} onChange={(v) => onPatchDetails({ weaknesses: v ?? null })}
          />
        </div>
      </section>

      <section className="space-y-3">
        <div>
          <Heading level={4}>Textos del informe</Heading>
          <Text size="sm" tone="muted">Se arman solos con los datos que cargaste y se actualizan si cambiás un valor.</Text>
        </div>
        <AutoText
          title="Por qué este valor" custom={ownWhy}
          emptyHint="Aparece cuando cargues los avisos o los puntos a favor."
          auto={autoWhy.length > 0 ? (
            <ul className="space-y-2">
              {autoWhy.map((p) => (
                <li key={p.title}>
                  <Text size="sm" weight="medium">{p.title}</Text>
                  <Text size="sm" tone="muted">{p.body}</Text>
                </li>
              ))}
            </ul>
          ) : null}
          onEdit={() => { setOwnWhy(true); if (autoWhy.length) onPatchRental({ why_points: autoWhy }) }}
          onReset={() => { setOwnWhy(false); onPatchRental({ why_points: undefined }) }}
        >
          <div className={G3}>
            {WHY_SLOTS.map((i) => (
              <div key={i} className="space-y-2">
                <TextField label={`Motivo ${i + 1}`} value={why[i]?.title} onChange={(v) => setWhy(i, 'title', v)} />
                <AreaField label="Explicación" rows={3} value={why[i]?.body} onChange={(v) => setWhy(i, 'body', v)} />
              </div>
            ))}
          </div>
        </AutoText>
        <AutoText
          title="Cómo leemos los avisos" custom={ownReading}
          emptyHint="Aparece con 3 avisos o más."
          auto={autoReading ? <Text size="sm" tone="muted">{autoReading}</Text> : null}
          onEdit={() => { setOwnReading(true); if (autoReading) onPatchRental({ comparables_reading: autoReading }) }}
          onReset={() => { setOwnReading(false); onPatchRental({ comparables_reading: undefined }) }}
        >
          <AreaField label="Tu lectura" rows={3} value={rental.comparables_reading} onChange={(comparables_reading) => onPatchRental({ comparables_reading })} />
        </AutoText>
      </section>

      <MoreFields title="Plan de precio, contrato y honorarios" summary={planSummary}>
        <div className={G4}>
          <NumField label="Días con el valor de prueba" placeholder="10" value={rental.trial_days} onChange={(trial_days) => onPatchRental({ trial_days })} />
          <NumField label="Día de revisión" placeholder="30" value={rental.review_day} onChange={(review_day) => onPatchRental({ review_day })} />
          <TextField label="Índice de ajuste" placeholder="IPC" value={rental.adjustment_index} onChange={(adjustment_index) => onPatchRental({ adjustment_index })} />
          <TextField label="Frecuencia del ajuste" placeholder="Trimestral" value={rental.adjustment_frequency} onChange={(adjustment_frequency) => onPatchRental({ adjustment_frequency })} />
          <NumField label="Plazo (meses)" placeholder="24" value={rental.term_months} onChange={(term_months) => onPatchRental({ term_months })} />
          <NumField label="Honorarios (%)" step="0.01" hint="Sobre el total del contrato." value={rental.fee_pct} onChange={(fee_pct) => onPatchRental({ fee_pct })} />
          <TextField
            label="Fecha de publicación" type="date" hint="Si la cargás, el informe muestra la fecha de revisión."
            value={rental.publication_date} onChange={(publication_date) => onPatchRental({ publication_date })}
          />
          <TextField
            label="Fecha de la tasación" type="date" hint="Vacía: sale la del día en que la creaste."
            value={rental.appraisal_date} onChange={(appraisal_date) => onPatchRental({ appraisal_date })}
          />
        </div>
        <Checkbox
          checked={rental.show_fee_amount === true}
          onChange={(show_fee_amount) => onPatchRental({ show_fee_amount })}
          label={feeText ? `Mostrar los honorarios en plata en el informe (${feeText})` : 'Mostrar los honorarios en plata en el informe'}
        />
      </MoreFields>

      <MoreFields
        title="Costo de un mes vacío"
        summary={vacancy && vacancyText
          ? `El informe dice: ${vacancy.complete ? '' : 'Más de '}${vacancyText} por cada mes sin inquilino.`
          : 'Cargá el valor recomendado.'}
      >
        <div className={G3}>
          <NumField label="Expensas ($ por mes)" value={rental.expenses} onChange={(expenses) => onPatchRental({ expenses })} />
          <NumField label="Servicios ($ por mes)" value={rental.services_monthly} onChange={(services_monthly) => onPatchRental({ services_monthly })} />
          <NumField label="Impuestos ($ por mes)" value={rental.taxes_monthly} onChange={(taxes_monthly) => onPatchRental({ taxes_monthly })} />
        </div>
      </MoreFields>

      <MoreFields title="Otros datos (opcional)" summary="Mínimo para negociar, tareas antes de publicar y fuente de los avisos.">
        <div className={G3}>
          <NumField label={`Mínimo para negociar (${symbol})`} error={priceError(rental.min_price)} value={rental.min_price} onChange={(min_price) => onPatchRental({ min_price })} />
          <LinesField label="Antes de publicar" value={rental.pre_publication_tasks} onChange={(pre_publication_tasks) => onPatchRental({ pre_publication_tasks })} />
          <TextField
            label="Fuente de los avisos" placeholder={autoComparablesSource(textInput) ?? 'Ej.: Zonaprop, diciembre de 2026'}
            hint="Vacío: sale el portal de los links y el mes."
            value={rental.comparables_source} onChange={(comparables_source) => onPatchRental({ comparables_source })}
          />
        </div>
        <Checkbox
          checked={rental.show_min_price === true}
          onChange={(show_min_price) => onPatchRental({ show_min_price })}
          label="Mostrar el mínimo para negociar en el informe"
        />
      </MoreFields>
    </div>
  )
}
