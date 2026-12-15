import { Check } from 'lucide-react'
import type { AppraisalContext } from '../../types'
import { calcWeightedArea, formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import {
  BRAND, OutlineCard, ReportPage, SoftCard, plural, splitLines, text, type BlockAttrs,
} from './rental-ui'

interface Props { data: { title?: string }; appraisal: AppraisalContext; attrs: BlockAttrs }

const TYPE_LABELS: Record<string, string> = {
  departamento: 'Departamento', depto: 'Departamento', casa: 'Casa', ph: 'PH',
  local: 'Local', oficina: 'Oficina', terreno: 'Terreno', cochera: 'Cochera',
}

function pct(weight: number): string {
  return `${formatNumber(Math.round(weight * 100))}%`
}

/** "Tu propiedad, en detalle" (bloque `property_data` cuando la tasación es de alquiler). */
export function RentalPropertyBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  const currency = appraisal.currency ?? 'ARS'
  const w = r.surface_weights

  const covered = Number(appraisal.covered_area) || 0
  const semi = Number(appraisal.semi_area) || 0
  const total = Number(appraisal.total_area) || 0
  const uncovered = Math.max(0, total - covered - semi)
  // Con pesos propios de la tasación se recalcula; si no, vale lo guardado.
  const weighted = w ? calcWeightedArea(covered, semi, total, w) : appraisal.weighted_area

  const m2 = (n: number, weight?: number) =>
    n > 0 ? `${formatArea(n)} m²${weight !== undefined ? ` (al ${pct(weight)})` : ''}` : null

  const typeRaw = text(appraisal.property_type)
  const typology = [
    [typeRaw ? (TYPE_LABELS[typeRaw.toLowerCase()] ?? typeRaw) : null, r.rooms ? plural(r.rooms, 'ambiente', 'ambientes') : null]
      .filter(Boolean).join(' '),
    r.bathrooms ? plural(r.bathrooms, 'baño', 'baños') : null,
  ].filter(Boolean).join(', ')

  const rows: Array<{ label: string; value: string | null }> = [
    { label: 'Ubicación', value: [text(appraisal.property_address), text(appraisal.neighborhood)].filter(Boolean).join(', ') || null },
    { label: 'Tipología', value: typology || null },
    { label: 'Piso', value: text(r.floor) },
    { label: 'Orientación', value: text(r.orientation) },
    { label: 'Antigüedad', value: r.age_years ? plural(r.age_years, 'año', 'años') : null },
    { label: 'Cochera', value: text(r.parking) },
    { label: 'Amenities', value: r.amenities?.length ? r.amenities.join(', ') : null },
    { label: 'Mascotas', value: text(r.pets) },
    { label: 'Expensas', value: formatMoney(r.expenses, currency) },
    { label: 'Superficie cubierta', value: m2(covered, w?.covered) },
    { label: 'Superficie semicubierta', value: m2(semi, w?.semi) },
    { label: 'Superficie descubierta', value: m2(uncovered, w?.uncovered) },
    { label: 'Superficie total', value: m2(total) },
    { label: 'Superficie ponderada', value: weighted ? `${formatArea(weighted)} m²` : null },
  ].filter((row) => row.value)

  const favor = splitLines(appraisal.swot?.strengths)
  const against = splitLines(appraisal.swot?.weaknesses)
  const tasks = r.pre_publication_tasks ?? []

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Tu propiedad, en detalle'}
      subtitle="Lo que relevamos en la visita y cómo influye en el valor"
      appraisal={appraisal}
    >
      {rows.length > 0 && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <div key={row.label} className="rounded-2xl bg-[#f2f2f2] px-5 py-3">
              <dt className="text-xs text-gray-600">{row.label}</dt>
              <dd className="mt-0.5 text-sm font-bold text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {(favor.length > 0 || against.length > 0) && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {favor.length > 0 && (
            <SoftCard>
              <h3 className="font-poppins text-base font-bold" style={{ color: BRAND }}>A favor</h3>
              <ul className="mt-3 flex flex-col gap-2">
                {favor.map((l) => (
                  <li key={l} className="flex items-start gap-2 text-sm text-ink">
                    <Check className="mt-0.5 h-4 w-4 shrink-0" style={{ color: BRAND }} strokeWidth={3} />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </SoftCard>
          )}
          {against.length > 0 && (
            <SoftCard>
              <h3 className="font-poppins text-base font-bold text-ink">A tener en cuenta</h3>
              <ul className="mt-3 flex flex-col gap-2">
                {against.map((l) => <li key={l} className="text-sm text-ink">{l}</li>)}
              </ul>
            </SoftCard>
          )}
        </div>
      )}

      {tasks.length > 0 && (
        <OutlineCard>
          <h3 className="font-poppins text-base font-bold" style={{ color: BRAND }}>Antes de publicar</h3>
          <ul className="mt-2 flex flex-col gap-1">
            {tasks.map((t) => <li key={t} className="text-sm text-ink">{t}</li>)}
          </ul>
        </OutlineCard>
      )}
    </ReportPage>
  )
}
