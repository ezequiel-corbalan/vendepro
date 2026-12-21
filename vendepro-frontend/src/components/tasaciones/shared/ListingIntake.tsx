'use client'
import { useEffect, useRef, useState } from 'react'
import { ImageIcon, Link2, Plus, Sparkles } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Textarea } from '@/components/ui/Input'
import { Text } from '@/components/ui/Typography'
import {
  clipboardImageFromEvent, extractComparableFromImage, extractComparableFromUrl, type ExtractedComparable,
} from './extract-comparable'
import { hasListingExtension } from './listing-extension'
import { crmPropertyIdFromUrl, readCrmComparable, type ComparableRowData } from './crm-comparables'
import type { AppraisalCurrency, AppraisalOperationType } from '../renderer/types'

/** Links pegados juntos, separados por renglones, espacios o comas. Sin repetidos. */
export function parseListingUrls(raw: string): string[] {
  return [...new Set((raw.match(/https?:\/\/[^\s,;]+/gi) ?? []).map((u) => u.replace(/[).]+$/, '')))]
}

export function emptyListingRow(currency: AppraisalCurrency): ComparableRowData {
  return {
    kind: 'publicacion', zonaprop_url: null, address: null, total_area: null, covered_area: null,
    price: null, usd_per_m2: null, days_on_market: null, views_per_day: null, age: null,
    closing_price_usd: null, closed_at: null, source_sold_property_id: null,
    currency,
  }
}

/**
 * Aviso leído → fila de comparable.
 * Venta: el precio viene siempre en dólares. Alquiler: en la moneda del aviso;
 * si no se reconoce, queda vacío. El USD/m² no se toma de lo leído: lo calcula
 * el código.
 */
export function rowFromListing(
  d: ExtractedComparable, currency: AppraisalCurrency, url: string | null = null, operation: AppraisalOperationType = 'alquiler',
): ComparableRowData {
  const venta = operation === 'venta'
  const priced = typeof d.price === 'number' && (venta || !!d.currency)
  return {
    ...emptyListingRow(priced && !venta ? d.currency! : currency),
    zonaprop_url: url ?? d.zonaprop_url ?? null,
    address: d.address ?? null,
    total_area: d.total_area ?? null,
    covered_area: d.covered_area ?? null,
    price: priced ? d.price : null,
    image_url: d.image_url ?? null,
    ...(venta
      ? { days_on_market: d.days_on_market ?? null, views_per_day: d.views_per_day ?? null, age: d.age ?? null }
      : {
          expenses: d.expenses ?? null, rooms: d.rooms ?? null, bathrooms: d.bathrooms ?? null,
          parking: d.parking ?? null, details: d.details ?? null,
        }),
  }
}

interface Job { name: string; url: string | null; read: () => Promise<ComparableRowData> }
interface Props {
  operation: AppraisalOperationType
  currency: AppraisalCurrency
  onAdd: (c: ComparableRowData) => void | Promise<void>
}

/** Carga de comparables en lote: links de portales y del CRM juntos, o varias capturas. */
export function ListingIntake({ operation, currency, onAdd }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  // En el editor cada alta pasa por la API: siempre se usa la última versión.
  const addRef = useRef(onAdd)
  addRef.current = onAdd
  const [raw, setRaw] = useState('')
  const [progress, setProgress] = useState<string | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const urls = parseListingUrls(raw)
  // Con la extensión de Chrome, los avisos se abren en el navegador del usuario.
  const [inBrowser, setInBrowser] = useState(false)
  useEffect(() => { hasListingExtension().then(setInBrowser) }, [])

  const runAll = async (jobs: Job[]) => {
    const failed: string[] = []
    setErrors([])
    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i]
      setProgress(`Leyendo ${i + 1} de ${jobs.length}…`)
      let row: ComparableRowData | null = null
      try {
        row = await job.read()
      } catch (e: any) {
        failed.push(`${job.name}: ${e?.message ?? 'no se pudo leer'}`)
        // El link no se pierde: queda la fila para completarla con una captura o a mano.
        if (job.url) row = { ...emptyListingRow(currency), zonaprop_url: job.url }
      }
      if (row) await addRef.current(row)
    }
    setErrors(failed)
    setProgress(null)
  }
  const readLinks = async () => {
    await runAll(urls.map((url) => {
      const crmId = crmPropertyIdFromUrl(url, window.location.host)
      // El link interno no se guarda en la tasación: el informe es público.
      if (crmId) return { name: url, url: null, read: () => readCrmComparable(crmId, operation) }
      return { name: url, url, read: async () => rowFromListing(await extractComparableFromUrl(url, operation), currency, url, operation) }
    }))
    setRaw('')
  }
  const readImages = (files: File[]) => runAll(files.map((f) => ({
    name: f.name, url: null,
    read: async () => rowFromListing(await extractComparableFromImage(f, operation), currency, null, operation),
  })))

  return (
    <Card
      className="space-y-3"
      onPaste={(e: React.ClipboardEvent) => {
        const file = clipboardImageFromEvent(e)
        if (file && !progress) { e.preventDefault(); readImages([file]) }
      }}
    >
      <Field label="Links de los comparables" hint="Pegá todos juntos: avisos de portales y propiedades de tu CRM.">
        <Textarea
          rows={3} value={raw} disabled={!!progress} onChange={(e) => setRaw(e.target.value)}
          placeholder={'https://www.zonaprop.com.ar/...\nhttps://www.argenprop.com/...'}
        />
      </Field>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button variant="outline" onClick={readLinks} disabled={urls.length === 0} loading={!!progress} icon={<Link2 className="h-4 w-4" />}>
          {progress ?? (urls.length > 1 ? `Leer ${urls.length} links` : 'Leer link')}
        </Button>
        <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={!!progress} icon={<ImageIcon className="h-4 w-4" />}>
          Subir capturas
        </Button>
        <Button variant="ghost" onClick={() => onAdd(emptyListingRow(currency))} disabled={!!progress} icon={<Plus className="h-4 w-4" />}>
          Cargar a mano
        </Button>
        {/* ds-todo: el DS no tiene control de archivo — ver ImageUpload. Candidato a "FileInput". */}
        <input
          ref={fileRef} type="file" accept="image/*" multiple className="hidden"
          onChange={(e) => { const f = Array.from(e.target.files ?? []); if (f.length) readImages(f); e.target.value = '' }}
        />
      </div>
      <Text size="xs" tone="muted">
        <Sparkles className="mr-1 inline h-3 w-3" />
        {operation === 'alquiler' ? 'Leemos precio, expensas, metros, ambientes y baños. ' : 'Leemos precio, metros y antigüedad. '}
        {inBrowser
          ? 'Cada aviso se abre un momento en tu Chrome y se cierra solo.'
          : 'Si el portal no deja leer el link, pegá una captura con Ctrl+V.'}
      </Text>
      {errors.length > 0 && (
        <Alert tone="warning" title={errors.length === 1 ? 'Un link no se pudo leer' : `${errors.length} links no se pudieron leer`}>
          <ul className="space-y-1">{errors.map((e) => <li key={e} className="break-words">{e}</li>)}</ul>
        </Alert>
      )}
    </Card>
  )
}
