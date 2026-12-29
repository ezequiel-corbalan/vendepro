'use client'
// Formularios de los bloques de venta con diseño para imprimir (`layout`).
// Los datos de mercado se cargan una vez en la plantilla; en cada tasación
// sólo cambian la zona y la foto de portada.
import { useState } from 'react'
import { BlockField, BlockInput, BlockTextarea } from '../BlockField'
import { Checkbox } from '@/components/ui/Choice'
import ImageUpload from '@/components/landings/ImageUpload'
import { ItemsEditor, LinesField, NumberField, TextField } from './RentalBlockForms'

interface Props { data: any; onPatch: (p: Record<string, unknown>) => void }

function Titles({ data, onPatch }: Props) {
  return (
    <>
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <TextField label="Subtítulo" value={data.subtitle} onChange={(subtitle) => onPatch({ subtitle })} />
    </>
  )
}

export function SaleValueForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <NumberField label="Días con el valor de prueba" value={data.trial_days} onChange={(trial_days) => onPatch({ trial_days })} />
      <NumberField label="Días hasta el cierre esperado" value={data.close_days} onChange={(close_days) => onPatch({ close_days })} />
    </div>
  )
}

export function SaleComparablesForm({ data, onPatch }: Props) {
  return <div className="space-y-3 p-3"><Titles data={data} onPatch={onPatch} /></div>
}

export function SaleMarketForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <Titles data={data} onPatch={onPatch} />
      <NumberField label="Propiedades en venta" value={data.published_count} onChange={(published_count) => onPatch({ published_count })} />
      <NumberField label="Propiedades vendidas" value={data.sold_count} onChange={(sold_count) => onPatch({ sold_count })} />
      <TextField label="Período de las ventas" hint="Ej.: septiembre de 2026" value={data.sold_period} onChange={(sold_period) => onPatch({ sold_period })} />
      <TextField label="Título de los avisos completos" value={data.quality_title} onChange={(quality_title) => onPatch({ quality_title })} />
      <ItemsEditor
        label="Cuántos avisos tienen…" max={5} items={data.quality ?? []}
        fields={[{ key: 'label', placeholder: 'Qué (ej.: Plano)' }, { key: 'pct', placeholder: 'Porcentaje', kind: 'number' }]}
        onChange={(quality) => onPatch({ quality })}
      />
      <TextField label="Nota" area value={data.note} onChange={(note) => onPatch({ note })} />
      <TextField label="Fuente" value={data.source_label} onChange={(source_label) => onPatch({ source_label })} />
    </div>
  )
}

export function SaleFunnelForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <Titles data={data} onPatch={onPatch} />
      <TextField label="Introducción" area value={data.body} onChange={(body) => onPatch({ body })} />
      <ItemsEditor
        label="Zonas según las vistas por día" max={6} items={data.ranges ?? []}
        fields={[{ key: 'label', placeholder: 'Nombre de la zona' }, { key: 'from', placeholder: 'Desde', kind: 'number' }, { key: 'to', placeholder: 'Hasta', kind: 'number' }]}
        onChange={(ranges) => onPatch({ ranges })}
      />
      <ItemsEditor
        label="Etapas hasta la propuesta" max={6} items={data.funnel ?? []}
        fields={[{ key: 'label', placeholder: 'Etapa' }, { key: 'value', placeholder: 'Cantidad', kind: 'number' }]}
        onChange={(funnel) => onPatch({ funnel })}
      />
      <TextField label="Frase de cierre" area value={data.highlight} onChange={(highlight) => onPatch({ highlight })} />
    </div>
  )
}

/** "2024; 1693" por renglón → puntos del gráfico. Un renglón a medias se ignora. */
export function parsePoints(raw: string): Array<{ label: string; value: number }> {
  return raw.split('\n').flatMap((line) => {
    const m = /^\s*(.+?)\s*[;\t]\s*([\d.,]+)\s*$/.exec(line)
    const value = m ? Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN
    return m && Number.isFinite(value) ? [{ label: m[1], value }] : []
  })
}

function ChartField({ chart, n, onChange }: { chart: any; n: number; onChange: (c: any) => void }) {
  const [raw, setRaw] = useState(() => (chart.points ?? []).map((p: any) => `${p.label}; ${p.value}`).join('\n'))
  return (
    <div className="space-y-2 rounded border border-gray-200 p-2">
      <TextField label={`Gráfico ${n}`} value={chart.title} onChange={(title) => onChange({ ...chart, title })} />
      <TextField label="Unidad" hint="Ej.: USD por m²" value={chart.unit} onChange={(unit) => onChange({ ...chart, unit })} />
      <BlockField label="Datos" hint="Uno por renglón: año; valor">
        <BlockTextarea rows={5} value={raw} onChange={(e) => { setRaw(e.target.value); onChange({ ...chart, points: parsePoints(e.target.value) }) }} />
      </BlockField>
    </div>
  )
}

export function SaleHistoryForm({ data, onPatch }: Props) {
  const charts: any[] = data.charts ?? []
  return (
    <div className="space-y-3 p-3">
      <Titles data={data} onPatch={onPatch} />
      {[0, 1].map((i) => (
        <ChartField key={i} n={i + 1} chart={charts[i] ?? { title: '', points: [] }}
          onChange={(c) => { const next = [charts[0], charts[1]]; next[i] = c; onPatch({ charts: next.filter((x) => x?.title) }) }} />
      ))}
      <TextField label="Nota" area value={data.note} onChange={(note) => onPatch({ note })} />
      <TextField label="Fuente" value={data.source_label} onChange={(source_label) => onPatch({ source_label })} />
    </div>
  )
}

const ZONE_NUMBERS: Array<[string, string]> = [
  ['min_m2_price', 'Mínimo USD/m²'], ['min_price', 'Mínimo USD'],
  ['median_m2_price', 'Mediana USD/m²'], ['median_price', 'Mediana USD'],
  ['avg_m2_price', 'Promedio USD/m²'], ['avg_price', 'Promedio USD'],
  ['published_count', 'Publicadas'], ['avg_area', 'Metraje promedio'],
]

/** Lo que cambia en cada tasación: se usa en el editor y en la carga exprés. */
export function SaleZoneFields({ data, onPatch }: Props) {
  return (
    <div className="space-y-3">
      <BlockField label="Barrio o zona">
        <BlockInput value={data.neighborhood_name ?? ''} placeholder="Ej.: Departamentos de 3 ambientes en Villa Devoto" onChange={(e) => onPatch({ neighborhood_name: e.target.value })} />
      </BlockField>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ZONE_NUMBERS.map(([key, label]) => (
          <NumberField key={key} label={label} value={data[key]} onChange={(v) => onPatch({ [key]: v ?? null })} />
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-xs uppercase tracking-wide text-gray-600">Imagen del mapa</span>
        <ImageUpload value={data.map_image_url ?? ''} onChange={(url) => onPatch({ map_image_url: url || null })} />
      </div>
    </div>
  )
}

export function SaleZoneForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <TextField label="Título" value={data.title} onChange={(title) => onPatch({ title })} />
      <SaleZoneFields data={data} onPatch={onPatch} />
      <TextField label="Fuente" value={data.source_label} onChange={(source_label) => onPatch({ source_label })} />
    </div>
  )
}

export function SaleConditionsForm({ data, onPatch }: Props) {
  return (
    <div className="space-y-3 p-3">
      <Titles data={data} onPatch={onPatch} />
      <NumberField label="Honorarios %" step="0.1" value={data.honorarios_pct ?? undefined} onChange={(honorarios_pct) => onPatch({ honorarios_pct })} />
      <NumberField label="Exclusividad (días)" value={data.exclusividad_dias ?? undefined} onChange={(exclusividad_dias) => onPatch({ exclusividad_dias })} />
      <TextField label="Aclaración de honorarios" area value={data.fee_note} onChange={(fee_note) => onPatch({ fee_note })} />
      <LinesField label="Documentación" value={data.required_docs ?? []} onChange={(required_docs) => onPatch({ required_docs })} />
      <LinesField label="Datos institucionales" value={data.lines ?? []} onChange={(lines) => onPatch({ lines })} />
      <Checkbox checked={data.show_agent_contact === true} onChange={(show_agent_contact) => onPatch({ show_agent_contact })} label="Mostrar los datos del asesor" />
    </div>
  )
}
