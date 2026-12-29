'use client'
import type { WizardState } from '../use-wizard-form'
import { Field, Input, Textarea } from '@/components/ui/Input'
import { priceError } from '@/lib/appraisal-validation'

interface Props {
  details: WizardState['details']
  onPatchDetails: (patch: Partial<WizardState['details']>) => void
  /** Ayudas para completar cada parte (notas → FODA, comparables → precios). */
  swotTools?: React.ReactNode
  priceTools?: React.ReactNode
}

export function StepDetails({ details, onPatchDetails, swotTools, priceTools }: Props) {
  return (
    <div className="space-y-8">
      {/* SWOT */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-ink">Análisis FODA</h3>
        {swotTools}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(
            [
              { key: 'strengths', label: 'Fortalezas' },
              { key: 'weaknesses', label: 'Debilidades' },
              { key: 'opportunities', label: 'Oportunidades' },
              { key: 'threats', label: 'Amenazas' },
            ] as const
          ).map(({ key, label }) => (
            <Field key={key} label={label}>
              <Textarea
                rows={3}
                value={details[key] ?? ''}
                onChange={(e) => onPatchDetails({ [key]: e.target.value || null })}
              />
            </Field>
          ))}
        </div>
      </section>

      {/* Prices */}
      <section className="space-y-4">
        <h3 className="text-base font-semibold text-ink">Valuación</h3>
        {priceTools}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Precio sugerido (USD)" error={priceError(details.suggested_price)}>
            <Input
              type="number"
              min={0}
              value={details.suggested_price ?? ''}
              onChange={(e) =>
                onPatchDetails({ suggested_price: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Precio de prueba (USD)" error={priceError(details.test_price)}>
            <Input
              type="number"
              min={0}
              value={details.test_price ?? ''}
              onChange={(e) =>
                onPatchDetails({ test_price: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
          </Field>
          <Field label="Precio de cierre esperado (USD)" error={priceError(details.expected_close_price)}>
            <Input
              type="number"
              min={0}
              value={details.expected_close_price ?? ''}
              onChange={(e) =>
                onPatchDetails({ expected_close_price: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
          </Field>
          <Field label="USD/m²" error={priceError(details.usd_per_m2)} hint="Se calcula solo con el precio sugerido y los metros. Si escribís el tuyo, queda el tuyo.">
            <Input
              type="number"
              min={0}
              value={details.usd_per_m2 ?? ''}
              onChange={(e) =>
                onPatchDetails({ usd_per_m2: e.target.value === '' ? null : Number(e.target.value) })
              }
            />
          </Field>
        </div>
      </section>
    </div>
  )
}
