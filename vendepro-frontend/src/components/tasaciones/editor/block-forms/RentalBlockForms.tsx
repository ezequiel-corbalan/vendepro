'use client'
// Formularios de los bloques del informe de alquiler. Comparten dos editores
// chicos (lista de ítems y lista de renglones) para no repetir el mismo
// armado en cada uno.
import { useState } from 'react'
import { BlockField, BlockInput, BlockTextarea } from '../BlockField'
import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Choice'
import ImageUpload from '@/components/landings/ImageUpload'

interface Props { data: any; onPatch: (p: Record<string, unknown>) => void }

type FieldDef = { key: string; placeholder: string; kind?: 'text' | 'number' | 'textarea' }

export function ItemsEditor({
  label, items, fields, max, onChange,
}: {
  label: string
  items: Array<Record<string, any>>
  fields: FieldDef[]
  max: number
  onChange: (next: Array<Record<string, any>>) => void
}) {
  const set = (i: number, key: string, raw: string, kind?: FieldDef['kind']) => {
    const value = kind === 'number' ? (raw === '' ? undefined : Number(raw)) : raw
    onChange(items.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)))
  }
  const empty = Object.fromEntries(fields.map((f) => [f.key, f.kind === 'number' ? 0 : '']))
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wide text-gray-600">{label}</span>
        {items.length < max && (
          <Button variant="ghost" size="sm" onClick={() => onChange([...items, empty])} className="p-0 text-xs text-brand-pink">
            + Agregar
          </Button>
        )}
      </div>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="space-y-1 rounded border border-gray-200 p-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-400">{i + 1}</span>
              <Button
                variant="ghost" size="sm"
                onClick={() => onChange(items.filter((_, idx) => idx !== i))}
                className="p-0 text-xs text-danger hover:opacity-80"
              >
                Eliminar
              </Button>
            </div>
            {fields.map((f) => f.kind === 'textarea' ? (
              <BlockTextarea key={f.key} rows={2} placeholder={f.placeholder} value={it[f.key] ?? ''} onChange={(e) => set(i, f.key, e.target.value)} />
            ) : (
              <BlockInput
                key={f.key}
                type={f.kind === 'number' ? 'number' : 'text'}
                placeholder={f.placeholder}
                value={it[f.key] ?? ''}
                onChange={(e) => set(i, f.key, e.target.value, f.kind)}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Lista de textos, uno por renglón. */
export function LinesField({ label, hint, value, onChange }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void }) {
  // Lo tipeado se muestra tal cual: si se mostrara la lista ya limpia, apretar
  // Enter no haría nada y no se podría agregar un renglón.
  const [raw, setRaw] = useState(() => (value ?? []).join('\n'))
  return (
    <BlockField label={label} hint={hint ?? 'Uno por renglón.'}>
      <BlockTextarea
        rows={4}
        value={raw}
        onChange={(e) => { setRaw(e.target.value); onChange(e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)) }}
      />
    </BlockField>
  )
}

export function TextField({ label, hint, value, onChange, area }: { label: string; hint?: string; value: unknown; onChange: (v: string) => void; area?: boolean }) {
  return (
    <BlockField label={label} hint={hint}>
      {area
        ? <BlockTextarea rows={2} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />
        : <BlockInput type="text" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} />}
    </BlockField>
  )
}

export function NumberField({ label, hint, value, step, onChange }: { label: string; hint?: string; value: unknown; step?: string; onChange: (v: number | undefined) => void }) {
  return (
    <BlockField label={label} hint={hint}>
      <BlockInput
        type="number" step={step}
        value={(value as number | undefined) ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </BlockField>
  )
}

const Note = ({ children }: { children: string }) => <p className="text-[11px] text-gray-500">{children}</p>

// ── rental_value ──────────────────────────────────────────────
export function RentalValueForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <Note>Los valores, los 3 puntos de &ldquo;por qué este valor&rdquo; y la comparación con el mercado salen de los datos de la tasación. Las cuentas las hace el sistema.</Note>
    </div>
  )
}

// ── rental_strategy ───────────────────────────────────────────
export function RentalStrategyForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <TextField label="Subtítulo" value={data.subtitle} onChange={(subtitle) => onPatch({ subtitle })} />
      <ItemsEditor
        label="Qué miramos para decidir" max={6} items={data.signals ?? []}
        fields={[
          { key: 'when', placeholder: 'Si pasa esto…' },
          { key: 'means', placeholder: 'puede significar…' },
          { key: 'action', placeholder: 'y hacemos esto' },
        ]}
        onChange={(signals) => onPatch({ signals })}
      />
      <TextField label="Nota al pie" area value={data.footnote} onChange={(footnote) => onPatch({ footnote })} />
      <Note>Las etapas, las fechas y el costo de un mes vacío se calculan con los datos de la tasación.</Note>
    </div>
  )
}

// ── rental_metrics ────────────────────────────────────────────
export function RentalMetricsForm({ data, onPatch }: Props) {
  const hood = data.neighborhood ?? {}
  const setHood = (patch: Record<string, unknown>) => {
    const next = { ...hood, ...patch }
    // El barrio va completo o no va.
    onPatch({ neighborhood: next.name ? { name: next.name, within_30: next.within_30 ?? 0, total: next.total ?? 0 } : undefined })
  }
  return (
    <div className="space-y-3 p-3">
      <Note>Siempre sobre las propiedades que llegaron a reserva. Con menos de 10 casos la página no se publica; el dato del barrio tampoco, y sólo aparece si coincide con el barrio de la propiedad.</Note>
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <NumberField label="Cantidad de casos" value={data.base_count} onChange={(base_count) => onPatch({ base_count })} />
      <TextField label="Qué son los casos" hint="Ej.: departamentos que llegaron a reserva" value={data.base_label} onChange={(base_label) => onPatch({ base_label })} />
      <TextField label="Fuente" hint="Ej.: CRM" value={data.source_label} onChange={(source_label) => onPatch({ source_label })} />
      <BlockField label="Fecha de corte">
        <BlockInput type="date" value={data.cutoff_date ?? ''} onChange={(e) => onPatch({ cutoff_date: e.target.value || undefined })} />
      </BlockField>
      <NumberField label="Mediana de días (publicado a reservado)" step="0.5" value={data.median_days} onChange={(median_days) => onPatch({ median_days })} />
      <NumberField label="% reservado en 30 días" value={data.pct_within_30} onChange={(pct_within_30) => onPatch({ pct_within_30 })} />
      <TextField label="Barrio" value={hood.name} onChange={(name) => setHood({ name })} />
      <NumberField label="Barrio: reservadas en 30 días" value={hood.within_30} onChange={(within_30) => setHood({ within_30 })} />
      <NumberField label="Barrio: total de reservadas" value={hood.total} onChange={(total) => setHood({ total })} />
      <TextField label="Título de las barras" value={data.buckets_title} onChange={(buckets_title) => onPatch({ buckets_title })} />
      <ItemsEditor
        label="Barras por tramo" max={6} items={data.buckets ?? []}
        fields={[{ key: 'label', placeholder: 'Tramo (ej.: Hasta 7 días)' }, { key: 'count', placeholder: 'Cantidad', kind: 'number' }]}
        onChange={(buckets) => onPatch({ buckets })}
      />
      <TextField label="Frase de cierre" area value={data.closing_text} onChange={(closing_text) => onPatch({ closing_text })} />
    </div>
  )
}

// ── rental_conditions ─────────────────────────────────────────
export function RentalConditionsForm({ data, onPatch }: Props) {
  const fee = data.main_fee ?? {}
  const setFee = (patch: Record<string, unknown>) => {
    const next = { ...fee, ...patch }
    onPatch({ main_fee: next.label && next.pct ? next : (next.label || next.pct || next.note ? next : undefined) })
  }
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <TextField label="Subtítulo" value={data.subtitle} onChange={(subtitle) => onPatch({ subtitle })} />
      <TextField label="Honorario principal" hint="Ej.: Honorarios por alquiler de vivienda" value={fee.label} onChange={(label) => setFee({ label })} />
      <NumberField label="Honorario principal %" step="0.01" value={fee.pct} onChange={(pct) => setFee({ pct })} />
      <TextField label="Aclaración" hint="Ej.: del total del contrato, a cargo del propietario." value={fee.note} onChange={(note) => setFee({ note })} />
      <ItemsEditor
        label="Otros honorarios" max={4} items={data.other_fees ?? []}
        fields={[
          { key: 'label', placeholder: 'Tipo (ej.: Alquiler comercial)' },
          { key: 'pct_text', placeholder: 'Porcentaje (ej.: 5%)' },
          { key: 'note', placeholder: 'Aclaración' },
        ]}
        onChange={(other_fees) => onPatch({ other_fees })}
      />
      <ItemsEditor
        label="El contrato que proponemos" max={8} items={data.contract_rows ?? []}
        fields={[{ key: 'label', placeholder: 'Concepto (ej.: Plazo)' }, { key: 'value', placeholder: 'Valor (ej.: 2 años)' }]}
        onChange={(contract_rows) => onPatch({ contract_rows })}
      />
      <LinesField label="Documentación necesaria" value={data.required_docs ?? []} onChange={(required_docs) => onPatch({ required_docs })} />
      <TextField label="Nota de la documentación" area value={data.docs_note} onChange={(docs_note) => onPatch({ docs_note })} />
      <Note>El monto de honorarios en pesos se activa en cada tasación y lo calcula el sistema.</Note>
    </div>
  )
}

// ── numbered_steps ────────────────────────────────────────────
export function NumberedStepsForm({ data, onPatch }: Props) {
  const item: FieldDef[] = [{ key: 'title', placeholder: 'Título' }, { key: 'body', placeholder: 'Texto', kind: 'textarea' }]
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <TextField label="Subtítulo" value={data.subtitle} onChange={(subtitle) => onPatch({ subtitle })} />
      <ItemsEditor label="Tarjetas" max={6} items={data.cards ?? []} fields={item} onChange={(cards) => onPatch({ cards })} />
      <TextField label="Título de los pasos" value={data.steps_title} onChange={(steps_title) => onPatch({ steps_title })} />
      <ItemsEditor label="Pasos" max={8} items={data.steps ?? []} fields={item} onChange={(steps) => onPatch({ steps })} />
      <TextField label="Frase destacada" area value={data.highlight} onChange={(highlight) => onPatch({ highlight })} />
      <ItemsEditor
        label="Números de respaldo" max={4} items={data.stats ?? []}
        fields={[{ key: 'value', placeholder: 'Número (ej.: +600)' }, { key: 'label', placeholder: 'Qué es' }]}
        onChange={(stats) => onPatch({ stats })}
      />
      <TextField label="Recuadro: título" value={data.note_title} onChange={(note_title) => onPatch({ note_title })} />
      <TextField label="Recuadro: texto" area value={data.note_body} onChange={(note_body) => onPatch({ note_body })} />
      <Checkbox
        checked={data.show_agent_contact === true}
        onChange={(checked) => onPatch({ show_agent_contact: checked })}
        label="Mostrar contacto del asesor"
      />
      <LinesField label="Datos institucionales" hint="Direcciones y matrícula, uno por renglón. La matrícula con el nombre de su titular adelante: “Ana Pérez · Corredora matriculada N° 123”." value={data.lines ?? []} onChange={(lines) => onPatch({ lines })} />
      <TextField label="Llamado a la acción" value={data.cta_text} onChange={(cta_text) => onPatch({ cta_text })} />
    </div>
  )
}

// ── services_grid: campos extra del informe de alquiler ──────
const SHOWCASE_EXTRA_KEYS = ['subtitle', 'portals_text', 'stats', 'stats_note', 'updates', 'source_note']

export function ShowcaseExtrasForm({ data, onPatch }: Props) {
  // Plegado salvo que el bloque ya use estos campos: en una plantilla de venta
  // el formulario queda igual que antes.
  const inUse = SHOWCASE_EXTRA_KEYS.some((k) => (Array.isArray(data[k]) ? data[k].length > 0 : !!data[k]))
  const [open, setOpen] = useState(inUse)
  if (!open) {
    return (
      <div className="px-3 pb-3">
        <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className="p-0 text-xs text-gray-500">
          Campos del informe de alquiler
        </Button>
      </div>
    )
  }
  return (
    <div className="space-y-3 px-3 pb-3">
      <span className="block border-t border-gray-200 pt-3 text-xs font-semibold text-gray-600">Informe de alquiler (opcional)</span>
      <TextField label="Subtítulo" value={data.subtitle} onChange={(subtitle) => onPatch({ subtitle })} />
      <TextField label="Dónde la publicamos" value={data.portals_text} onChange={(portals_text) => onPatch({ portals_text })} />
      <LogosEditor logos={data.portals_logos ?? []} onChange={(portals_logos) => onPatch({ portals_logos })} />
      <ItemsEditor
        label="Comunidad en redes" max={4} items={data.stats ?? []}
        fields={[{ key: 'value', placeholder: 'Número (ej.: +50.000)' }, { key: 'label', placeholder: 'Qué es' }]}
        onChange={(stats) => onPatch({ stats })}
      />
      <TextField label="Nota de la comunidad" area value={data.stats_note} onChange={(stats_note) => onPatch({ stats_note })} />
      <ItemsEditor
        label="Cómo informamos al propietario" max={4} items={data.updates ?? []}
        fields={[{ key: 'title', placeholder: 'Momento' }, { key: 'body', placeholder: 'Qué hacemos', kind: 'textarea' }]}
        onChange={(updates) => onPatch({ updates })}
      />
      <TextField label="Fuente de los datos" value={data.source_note} onChange={(source_note) => onPatch({ source_note })} />
    </div>
  )
}

/** Logos de los portales donde se publica. El último casillero agrega uno nuevo. */
function LogosEditor({ logos, onChange }: { logos: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="space-y-2">
      <span className="text-xs uppercase tracking-wide text-gray-600">Logos de portales</span>
      {logos.map((url, i) => (
        <div key={url} className="flex items-center justify-between gap-2 rounded border border-gray-200 p-2">
          <img src={url} alt="" className="h-8 w-auto max-w-[10rem] object-contain" />
          <Button
            variant="ghost" size="sm" onClick={() => onChange(logos.filter((_, idx) => idx !== i))}
            className="p-0 text-xs text-danger hover:opacity-80"
          >
            Eliminar
          </Button>
        </div>
      ))}
      {logos.length < 8 && (
        <ImageUpload key={logos.length} value="" onChange={(url) => { if (url && !logos.includes(url)) onChange([...logos, url]) }} />
      )}
    </div>
  )
}

/**
 * Valores con los que arranca cada tasación hecha con la plantilla. Sólo se
 * edita en la plantilla: en una tasación ya están en sus propios campos.
 */
export function RentalDefaultsForm({ data, onPatch }: Props) {
  const d = data.defaults ?? {}
  const set = (patch: Record<string, unknown>) => onPatch({ defaults: { ...d, ...patch } })
  return (
    <div className="space-y-3 px-3 pb-3">
      <span className="block border-t border-gray-200 pt-3 text-xs font-semibold text-gray-600">Se completa solo en cada tasación nueva</span>
      <TextField label="Índice de ajuste" hint="Ej.: IPC" value={d.adjustment_index} onChange={(v) => set({ adjustment_index: v || undefined })} />
      <TextField label="Frecuencia del ajuste" hint="Ej.: Trimestral" value={d.adjustment_frequency} onChange={(v) => set({ adjustment_frequency: v || undefined })} />
      <NumberField label="Plazo (meses)" value={d.term_months} onChange={(term_months) => set({ term_months })} />
      <NumberField label="Días con el valor de prueba" value={d.trial_days} onChange={(trial_days) => set({ trial_days })} />
      <NumberField label="Día de revisión" value={d.review_day} onChange={(review_day) => set({ review_day })} />
      <LinesField label="Antes de publicar" value={d.pre_publication_tasks ?? []} onChange={(pre_publication_tasks) => set({ pre_publication_tasks })} />
      <Checkbox
        checked={d.show_fee_amount === true} onChange={(show_fee_amount) => set({ show_fee_amount })}
        label="Mostrar los honorarios en plata"
      />
    </div>
  )
}
