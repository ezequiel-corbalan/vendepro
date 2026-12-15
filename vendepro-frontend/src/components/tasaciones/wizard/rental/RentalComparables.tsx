'use client'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Building2, ImageIcon, Link2, Plus, Sparkles, X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Field, Input, Select } from '@/components/ui/Input'
import { StatTile } from '@/components/ui/StatTile'
import { Heading, Text } from '@/components/ui/Typography'
import ImageUpload from '@/components/landings/ImageUpload'
import {
  formatMoney, formatPct, summarizeRentalMarket, MIN_COMPARABLES_FOR_AVERAGE,
} from '@/lib/rental-appraisal-math'
import {
  clipboardImageFromEvent, extractComparableFromImage, extractComparableFromUrl, type ExtractedComparable,
} from '../../shared/extract-comparable'
import type { AppraisalCurrency, AppraisalRentalData } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'
import { NumField, TextField, AreaField } from './fields'

export type RentalComparableRow = WizardState['comparables'][number]

export function emptyRentalComparable(currency: AppraisalCurrency): RentalComparableRow {
  return {
    kind: 'publicacion', zonaprop_url: null, address: null, total_area: null, covered_area: null,
    price: null, usd_per_m2: null, days_on_market: null, views_per_day: null, age: null,
    closing_price_usd: null, closed_at: null, source_sold_property_id: null,
    currency,
  }
}

interface Props {
  comparables: RentalComparableRow[]
  currency: AppraisalCurrency
  /** Valores y m² cubiertos de la propiedad, para la comparación en vivo. */
  recommendedPrice: number | null | undefined
  testPrice: number | null | undefined
  coveredArea: number | null | undefined
  rental: AppraisalRentalData
  onAdd: (c: RentalComparableRow) => void
  onPatch: (index: number, patch: Partial<RentalComparableRow>) => void
  onRemove: (index: number) => void
  onMove: (index: number, delta: -1 | 1) => void
  onPatchRental: (patch: Partial<AppraisalRentalData>) => void
  /** Panel angosto del editor: como mucho dos columnas. */
  compact?: boolean
}

function diffLabel(diffPct: number): string {
  const abs = formatPct(Math.abs(diffPct)) ?? ''
  if (diffPct === 0) return 'Igual al promedio'
  return `${abs} ${diffPct < 0 ? 'por debajo' : 'por encima'} del promedio`
}

/** Paso "Comparables" de una tasación de alquiler: avisos publicados, en la moneda del aviso. */
export function RentalComparables({
  comparables, currency, recommendedPrice, testPrice, coveredArea, rental,
  onAdd, onPatch, onRemove, onMove, onPatchRental, compact,
}: Props) {
  const market = summarizeRentalMarket({
    recommendedPrice, testPrice, coveredArea, currency,
    comparables: comparables.map((c) => ({ price: c.price, covered_area: c.covered_area, currency: c.currency })),
  })
  const missing = MIN_COMPARABLES_FOR_AVERAGE - market.countedCount

  return (
    <div className="space-y-6">
      <header>
        <Heading level={3}>Con qué compite la propiedad</Heading>
        <Text size="sm" tone="muted" className="mt-1">
          Sumá 3 o 4 alquileres similares publicados hoy. Pegá el link del aviso y lo leemos; si el portal no deja,
          pegá una captura. El precio se guarda tal cual está publicado, sin convertir.
        </Text>
      </header>

      {/* Las cuentas en vivo: lo mismo que va a salir en el informe. */}
      <div className={compact ? 'grid grid-cols-1 gap-3' : 'grid grid-cols-1 gap-3 sm:grid-cols-3'}>
        <StatTile
          label={market.avgPerM2 !== null ? `Promedio de ${market.countedCount} avisos` : 'Promedio por m²'}
          value={market.avgPerM2 !== null ? `${formatMoney(market.avgPerM2, currency)} / m²` : 'Sin promedio'}
        />
        <StatTile
          label="La propiedad, al valor recomendado"
          value={market.propertyPerM2 !== null ? `${formatMoney(market.propertyPerM2, currency)} / m²` : 'Falta valor o m²'}
        />
        <StatTile
          label="Recomendado contra el mercado"
          value={market.recommended ? diffLabel(market.recommended.diffPct) : 'Sin comparación'}
        />
      </div>
      {missing > 0 && (
        <Alert tone="info">
          {`Con menos de ${MIN_COMPARABLES_FOR_AVERAGE} avisos en ${currency === 'ARS' ? 'pesos' : 'dólares'} el informe no muestra promedio ni comparación. `}
          {missing === 1 ? 'Falta 1.' : `Faltan ${missing}.`}
        </Alert>
      )}

      <div>
        <Button onClick={() => onAdd(emptyRentalComparable(currency))} icon={<Plus className="h-4 w-4" />}>
          Agregar aviso
        </Button>
      </div>

      {comparables.length === 0 ? (
        <div className="rounded-card border border-dashed border-gray-300">
          <EmptyState icon={<Building2 className="h-6 w-6" />} title="Todavía no agregaste avisos." />
        </div>
      ) : (
        <div className="space-y-3">
          {comparables.map((c, i) => (
            <RentalComparableCard
              key={i}
              index={i}
              comparable={c}
              currency={currency}
              compact={compact}
              perM2={market.perM2[i] ?? null}
              onPatch={(patch) => onPatch(i, patch)}
              onRemove={() => onRemove(i)}
              onMoveUp={i > 0 ? () => onMove(i, -1) : undefined}
              onMoveDown={i < comparables.length - 1 ? () => onMove(i, 1) : undefined}
            />
          ))}
        </div>
      )}

      <section className={compact ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 gap-4 md:grid-cols-3'}>
        <AreaField
          label="Cómo lo leemos" className={compact ? undefined : 'md:col-span-2'} rows={3}
          hint="Tu lectura de los avisos, con tus palabras. Si lo dejás vacío no sale."
          value={rental.comparables_reading} onChange={(comparables_reading) => onPatchRental({ comparables_reading })}
        />
        <TextField
          label="Fuente" placeholder="Ej.: Zonaprop, diciembre de 2026"
          value={rental.comparables_source} onChange={(comparables_source) => onPatchRental({ comparables_source })}
        />
      </section>
    </div>
  )
}

function RentalComparableCard({
  index, comparable, currency, perM2, onPatch, onRemove, onMoveUp, onMoveDown, compact,
}: {
  compact?: boolean
  index: number
  comparable: RentalComparableRow
  currency: AppraisalCurrency
  perM2: number | null
  onPatch: (patch: Partial<RentalComparableRow>) => void
  onRemove: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cur: AppraisalCurrency = comparable.currency ?? currency
  const otherCurrency = cur !== currency

  // Lo leído sólo completa lo que está vacío: nunca pisa lo que cargó el asesor.
  const apply = (d: ExtractedComparable) => {
    const patch: Partial<RentalComparableRow> = {}
    const fill = <K extends keyof RentalComparableRow>(key: K, value: RentalComparableRow[K] | null | undefined) => {
      const current = comparable[key]
      if (value !== null && value !== undefined && (current === null || current === undefined || current === '')) patch[key] = value
    }
    fill('address', d.address)
    fill('zonaprop_url', d.zonaprop_url)
    fill('total_area', d.total_area)
    fill('covered_area', d.covered_area)
    fill('expenses', d.expenses)
    fill('rooms', d.rooms)
    fill('bathrooms', d.bathrooms)
    fill('parking', d.parking)
    fill('details', d.details)
    if (typeof d.price === 'number' && d.currency && (comparable.price === null || comparable.price === undefined)) {
      patch.price = d.price
      patch.currency = d.currency
    }
    if (Object.keys(patch).length > 0) onPatch(patch)
  }

  const run = async (job: () => Promise<ExtractedComparable>) => {
    setBusy(true)
    setError(null)
    try {
      apply(await job())
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo leer el aviso')
    } finally {
      setBusy(false)
    }
  }
  const readLink = () => {
    const url = (comparable.zonaprop_url ?? '').trim()
    if (!url) { setError('Pegá el link del aviso.'); return }
    run(() => extractComparableFromUrl(url, 'alquiler'))
  }
  const readImage = (file: File) => run(() => extractComparableFromImage(file, 'alquiler'))

  return (
    <Card
      className="space-y-4"
      onPaste={(e: React.ClipboardEvent) => {
        const file = clipboardImageFromEvent(e)
        if (file) { e.preventDefault(); readImage(file) }
      }}
    >
      <div className="flex items-center gap-2">
        <Text size="sm" weight="semibold" className="min-w-0 flex-1 truncate">
          {comparable.address || `Aviso ${index + 1}`}
        </Text>
        <Text size="sm" weight="semibold" tone={perM2 !== null ? 'primary' : 'muted'} className="whitespace-nowrap">
          {perM2 !== null ? `${formatMoney(perM2, currency)} por m²` : otherCurrency ? 'Otra moneda: no entra en las cuentas' : 'Falta precio o m² cubiertos'}
        </Text>
        {onMoveUp && (
          <Button variant="ghost" size="icon" onClick={onMoveUp} aria-label="Subir"><ArrowUp className="h-4 w-4" /></Button>
        )}
        {onMoveDown && (
          <Button variant="ghost" size="icon" onClick={onMoveDown} aria-label="Bajar"><ArrowDown className="h-4 w-4" /></Button>
        )}
        <Button variant="ghost" size="icon" onClick={onRemove} aria-label="Eliminar aviso" className="text-danger">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label="Link del aviso" className="flex-1">
          <Input
            type="url" placeholder="https://www.zonaprop.com.ar/..."
            value={comparable.zonaprop_url ?? ''}
            onChange={(e) => onPatch({ zonaprop_url: e.target.value || null })}
          />
        </Field>
        <Button variant="outline" onClick={readLink} loading={busy} icon={<Link2 className="h-4 w-4" />}>
          Leer aviso
        </Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={busy} icon={<ImageIcon className="h-4 w-4" />}>
          Subir captura
        </Button>
        {/* ds-todo: el DS no tiene control de archivo — ver ImageUpload. Candidato a "FileInput". */}
        <input
          ref={fileRef} type="file" accept="image/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) readImage(f); e.target.value = '' }}
        />
      </div>
      <Text size="xs" tone="muted">
        <Sparkles className="mr-1 inline h-3 w-3" />
        También podés pegar una captura con Ctrl+V sobre esta tarjeta. Lo leído sólo completa los campos vacíos.
      </Text>
      {error && <Alert tone="warning">{error}</Alert>}

      <div className={compact ? 'grid grid-cols-1 gap-3 md:grid-cols-2' : 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4'}>
        <TextField label="Dirección" className={compact ? 'md:col-span-2' : 'lg:col-span-2'} value={comparable.address} onChange={(v) => onPatch({ address: v ?? null })} />
        <NumField label="Precio por mes" value={comparable.price} onChange={(v) => onPatch({ price: v ?? null })} />
        <Field label="Moneda">
          <Select value={cur} onChange={(e) => onPatch({ currency: e.target.value as AppraisalCurrency })}>
            <option value="ARS">Pesos</option>
            <option value="USD">Dólares</option>
          </Select>
        </Field>
        <NumField label="m² cubiertos" value={comparable.covered_area} onChange={(v) => onPatch({ covered_area: v ?? null })} />
        <NumField label="m² totales" value={comparable.total_area} onChange={(v) => onPatch({ total_area: v ?? null })} />
        <NumField label="Expensas ($)" value={comparable.expenses} onChange={(v) => onPatch({ expenses: v ?? null })} />
        <NumField label="Ambientes" value={comparable.rooms} onChange={(v) => onPatch({ rooms: v ?? null })} />
        <NumField label="Baños" value={comparable.bathrooms} onChange={(v) => onPatch({ bathrooms: v ?? null })} />
        <TextField
          label="Qué destaca" className={compact ? 'md:col-span-2' : 'lg:col-span-3'} placeholder="Ej.: Pileta, gimnasio y SUM"
          value={comparable.details} onChange={(v) => onPatch({ details: v ?? null })}
        />
      </div>

      <Field label="Foto del aviso (opcional)">
        <ImageUpload value={comparable.image_url ?? ''} onChange={(url) => onPatch({ image_url: url || null })} />
      </Field>
    </Card>
  )
}
