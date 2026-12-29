import { useEffect, useRef, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { usesSaleReport } from '@/lib/sale-report'
import { getTemplate } from '../../shared/api'
import type { AppraisalRentalData, TemplateBlock } from '../../renderer/types'
import type { AutofillData, WizardState } from '../use-wizard-form'

const num = (v: unknown): number | undefined => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

/** Valores con los que arranca una tasación hecha con esta plantilla. */
export function defaultsFromTemplate(blocks: TemplateBlock[]): Partial<AppraisalRentalData> {
  const data = blocks.find((b) => b.type === 'rental_conditions')?.data as any
  if (!data) return {}
  return { ...(data.defaults ?? {}), ...(num(data.main_fee?.pct) ? { fee_pct: data.main_fee.pct } : {}) }
}

/** Propiedad cargada en el CRM → datos de la tasación. */
export function fillFromProperty(p: any): AutofillData {
  const parking = num(p?.parking_spaces)
  return {
    property: {
      address: p?.address || undefined,
      neighborhood: p?.neighborhood || undefined,
      city: p?.city || undefined,
      property_type: p?.property_type || undefined,
      covered_area: num(p?.covered_m2),
      total_area: num(p?.size_m2),
    },
    rental: {
      rooms: num(p?.rooms),
      bathrooms: num(p?.bathrooms),
      age_years: num(p?.antiquity_years),
      parking: parking ? `${parking} ${parking === 1 ? 'cochera' : 'cocheras'}` : undefined,
      // Las expensas en dólares no se mezclan con valores en pesos.
      expenses: p?.expenses_currency === 'USD' ? undefined : num(p?.expenses),
    },
  }
}

/** Ficha que completó el propietario → datos de la tasación. */
export function fillFromFicha(f: any): AutofillData {
  const covered = num(f?.covered_area)
  const semi = num(f?.semi_area)
  const uncovered = num(f?.uncovered_area)
  return {
    property: {
      address: f?.address ?? undefined,
      neighborhood: f?.neighborhood ?? undefined,
      property_type: f?.property_type ?? undefined,
      covered_area: covered,
      semi_area: semi,
      total_area: covered ? covered + (semi ?? 0) + (uncovered ?? 0) : undefined,
    },
    rental: {
      unit: f?.unit ?? undefined,
      rooms: num(f?.rooms),
      bathrooms: num(f?.bathrooms),
      floor: f?.floor_number ? String(f.floor_number) : undefined,
      orientation: f?.disposition ?? undefined,
      age_years: num(f?.age),
    },
    contact_name: f?.owner_name ?? null,
  }
}

interface Options {
  /** Los valores de la plantilla (honorarios, plazo, portada) son sólo de alquiler. */
  isRental: boolean
  /** Al editar una tasación guardada no se completa nada solo. */
  isEditMode: boolean
  state: WizardState
  onFill: (fill: AutofillData, overwrite?: boolean) => void
  onPatchOverride: (blockId: string, patch: Record<string, unknown>) => void
}

/**
 * Completa una tasación nueva con lo que el sistema ya sabe: la propiedad
 * elegida del CRM, la ficha del lead y, en alquiler, la plantilla.
 */
export function useAppraisalAutofill({ isRental, isEditMode, state, onFill, onPatchOverride }: Options) {
  const [blocks, setBlocks] = useState<TemplateBlock[]>([])
  // Todos los bloques de la plantilla elegida, sea cual sea (null = sin saber).
  const [templateBlocks, setTemplateBlocks] = useState<TemplateBlock[] | null>(null)
  const [sources, setSources] = useState<{ property?: boolean; ficha?: boolean }>({})
  const [photo, setPhoto] = useState<string | null>(null)
  const usedPhoto = useRef<string | null>(null)

  useEffect(() => {
    setTemplateBlocks(null)
    if (!state.template_id) { setBlocks([]); return }
    let cancelled = false
    getTemplate(state.template_id)
      .then((t) => {
        if (cancelled) return
        const list = (t?.blocks ?? []) as TemplateBlock[]
        setTemplateBlocks(list)
        // En venta sólo interesan las plantillas para imprimir (portada y zona):
        // con las demás la carga sigue igual que siempre.
        setBlocks(isRental || usesSaleReport(list) ? list : [])
        if (isRental && !isEditMode) onFill({ rental: defaultsFromTemplate(list) })
      })
      .catch(() => { /* sin plantilla no hay valores por defecto: se cargan a mano */ })
    return () => { cancelled = true }
  }, [isRental, state.template_id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isEditMode || !state.property_id) return
    let cancelled = false
    apiFetch('properties', `/properties/${state.property_id}`)
      .then((r) => (r.ok ? (r.json() as Promise<any>) : null))
      .then((p) => {
        if (cancelled || !p) return
        // Elegir otra propiedad pisa los datos de la anterior.
        onFill(fillFromProperty(p), true)
        setPhoto(p.cover_photo || p.photos?.[0]?.url || null)
        setSources((s) => ({ ...s, property: true }))
      })
      .catch(() => { /* se carga a mano */ })
    return () => { cancelled = true }
  }, [isEditMode, state.property_id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isEditMode || !state.lead_id) return
    let cancelled = false
    apiFetch('properties', `/fichas?lead_id=${state.lead_id}`)
      .then((r) => (r.ok ? (r.json() as Promise<any>) : null))
      .then((list) => {
        if (cancelled || !Array.isArray(list) || list.length === 0) return
        onFill(fillFromFicha(list[0]))
        setSources((s) => ({ ...s, ficha: true }))
      })
      .catch(() => { /* sin ficha: se carga a mano */ })
    return () => { cancelled = true }
  }, [isEditMode, state.lead_id]) // eslint-disable-line react-hooks/exhaustive-deps

  const coverBlock = blocks.find((b) => b.type === 'cover') ?? null
  const coverUrl = coverBlock
    ? ((state.blockOverrides[coverBlock.id]?.cover_image_url ?? (coverBlock.data as any)?.cover_image_url ?? null) as string | null)
    : null

  // La foto de la propiedad va a la portada, salvo que ya haya una elegida a mano.
  useEffect(() => {
    if (!coverBlock || !photo || coverUrl === photo) return
    if (coverUrl && coverUrl !== usedPhoto.current) return
    usedPhoto.current = photo
    onPatchOverride(coverBlock.id, { cover_image_url: photo })
  }, [coverBlock?.id, photo]) // eslint-disable-line react-hooks/exhaustive-deps

  const zoneBlock = isRental ? null : blocks.find((b) => b.type === 'zone_map') ?? null

  return {
    blocks,
    templateBlocks,
    zone: zoneBlock ? { ...(zoneBlock.data as Record<string, unknown>), ...(state.blockOverrides[zoneBlock.id] ?? {}) } : null,
    patchZone: (patch: Record<string, unknown>) => { if (zoneBlock) onPatchOverride(zoneBlock.id, patch) },
    sources,
    coverUrl,
    setCover: coverBlock
      ? (url: string | null) => onPatchOverride(coverBlock.id, { cover_image_url: url })
      : undefined,
  }
}
