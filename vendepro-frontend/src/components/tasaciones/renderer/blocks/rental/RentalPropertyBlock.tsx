import type { AppraisalContext } from '../../types'
import { calcWeightedArea, formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import {
  BRAND, CheckItem, OutlineCard, ReportPage, RowsTable, SoftCard, plural, splitLines, text, type BlockAttrs,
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
  // Sin los metros cubiertos no se puede saber cuánto es descubierto ni ponderar.
  const uncovered = covered > 0 ? Math.max(0, total - covered - semi) : 0
  // Con pesos propios de la tasación se recalcula; si no, vale lo guardado.
  const weighted = covered <= 0 ? null : w ? calcWeightedArea(covered, semi, total, w) : appraisal.weighted_area

  const m2 = (n: number, weight?: number) =>
    n > 0 ? `${formatArea(n)} m²${weight !== undefined ? ` (al ${pct(weight)})` : ''}` : null

  const typeRaw = text(appraisal.property_type)
  const typology = [
    [typeRaw ? (TYPE_LABELS[typeRaw.toLowerCase()] ?? typeRaw) : null, r.rooms ? plural(r.rooms, 'ambiente', 'ambientes') : null]
      .filter(Boolean).join(' '),
    r.bathrooms ? plural(r.bathrooms, 'baño', 'baños') : null,
  ].filter(Boolean).join(', ')

  const allRows: Array<{ label: string; value: string | null }> = [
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
  ]
  const rows = allRows.filter((row): row is { label: string; value: string } => !!row.value)

  const favor = splitLines(appraisal.swot?.strengths)
  const against = splitLines(appraisal.swot?.weaknesses)
  // Oportunidades y riesgos se cargan sólo en venta.
  const isRental = appraisal.operation_type === 'alquiler'
  const chances = isRental ? [] : splitLines(appraisal.swot?.opportunities)
  const risks = isRental ? [] : splitLines(appraisal.swot?.threats)
  const tasks = r.pre_publication_tasks ?? []

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Tu propiedad, en detalle'}
      subtitle="Lo que relevamos en la visita y cómo influye en el valor"
      appraisal={appraisal}
    >
      {rows.length > 0 && <RowsTable rows={rows} />}

      {(favor.length > 0 || against.length > 0 || chances.length > 0 || risks.length > 0) && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {favor.length > 0 && <TraitsCard title="A favor" lines={favor} />}
          {against.length > 0 && <TraitsCard title="A tener en cuenta" lines={against} />}
          {chances.length > 0 && <TraitsCard title="Oportunidades" lines={chances} />}
          {risks.length > 0 && <TraitsCard title="Riesgos" lines={risks} />}
        </div>
      )}

      {tasks.length > 0 && (
        <OutlineCard>
          <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>Antes de publicar</h3>
          <ul className={`mt-3 grid grid-cols-1 gap-2 ${tasks.length > 2 ? 'sm:grid-cols-2' : ''}`}>
            {tasks.map((t) => <CheckItem key={t}>{t}</CheckItem>)}
          </ul>
        </OutlineCard>
      )}
    </ReportPage>
  )
}

function TraitsCard({ title, lines }: { title: string; lines: string[] }) {
  return (
    <SoftCard>
      <h3 className="font-poppins text-lg font-semibold" style={{ color: BRAND }}>{title}</h3>
      <ul className="mt-2 flex flex-col gap-1.5">
        {lines.map((l) => <li key={l} className="text-sm font-medium text-ink sm:text-[0.95rem]">{l}</li>)}
      </ul>
    </SoftCard>
  )
}
