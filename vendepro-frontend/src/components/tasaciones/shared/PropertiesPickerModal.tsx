'use client'
import { Building2, MapPin, Calendar } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { PropertyStageBadge } from '@/components/ui/PropertyStageBadge'
import type { ComparableData } from './ComparableCard'
import {
  ComparablePickerModal, formatPriceUsd, formatPickerDate,
  type ComparableSource,
} from './ComparablePickerModal'

interface PropertyLite {
  id: string
  address: string
  neighborhood?: string | null
  property_type?: string | null
  size_m2?: number | null
  asking_price?: number | null
  currency?: string | null
  commercial_stage?: string | null
  owner_name?: string | null
  agent_name?: string | null
  updated_at?: string | null
  covered_m2?: number | null
  /** Precio y fecha reales de la venta (Ingresos de la propiedad). */
  sold_price?: number | null
  sold_date?: string | null
}

interface Props {
  open: boolean
  onClose: () => void
  /** Se invoca con los datos ya mapeados a un comparable (kind según stage). */
  onPick: (data: ComparableData) => void
}

/** Vendida Y con el precio de venta cargado: lo único que es un cierre real. */
function cierreDe(p: PropertyLite): number | null {
  const isVendida = (p.commercial_stage ?? '').toLowerCase() === 'vendida'
  return isVendida && p.sold_price ? p.sold_price : null
}

/**
 * Mapea una propiedad del CRM → ComparableData. El cierre sale sólo de
 * `sold_price`/`sold_date`: el precio publicado no es a cuánto se vendió, ni la
 * última edición es la fecha. Una vendida sin ese dato entra como publicación.
 */
export function mapPropertyToComparable(p: PropertyLite): ComparableData {
  const cierre = cierreDe(p)
  const usdPrice = (p.currency && p.currency !== 'USD') ? null : (p.asking_price ?? null)
  return {
    kind: cierre ? 'venta' : 'publicacion',
    address: p.address,
    total_area: p.size_m2 ?? null,
    covered_area: p.covered_m2 ?? null,
    price: usdPrice,
    closing_price_usd: cierre,
    closed_at: cierre ? (p.sold_date ?? null) : null,
    usd_per_m2: null,
    age: null,
    days_on_market: null,
    views_per_day: null,
    zonaprop_url: null,
    source_sold_property_id: null,
  }
}

/** Sólo lo propio de esta fuente: la pantalla vive en ComparablePickerModal. */
const fuente: ComparableSource<PropertyLite> = {
  title: 'Elegir desde una propiedad cargada',
  icon: <Building2 className="w-5 h-5" />,
  searchPlaceholder: 'Buscar dirección, barrio, dueño…',
  filters: [{
    key: 'stage',
    placeholder: 'Estado: cualquiera',
    kind: 'select',
    options: [
      { value: 'propuesta', label: 'Propuestas' },
      { value: 'captada', label: 'Captadas' },
      { value: 'publicada', label: 'Publicadas' },
      { value: 'reservada', label: 'Reservadas' },
      { value: 'vendida', label: 'Solo vendidas' },
      { value: 'perdida', label: 'Perdidas' },
    ],
  }],
  hint: (
    <>
      Las <strong>vendidas</strong> con el precio de venta cargado se agregan como cierre real;
      el resto, con su precio publicado.
    </>
  ),
  load: async () => {
    const data = (await (await apiFetch('properties', '/properties')).json()) as any
    return Array.isArray(data) ? data : Array.isArray(data?.properties) ? data.properties : []
  },
  rowKey: p => p.id,
  searchable: p => [p.address, p.neighborhood, p.property_type, p.owner_name, p.agent_name]
    .filter(Boolean).join(' '),
  matches: (p, f) => !f.stage || (p.commercial_stage ?? '').toLowerCase() === f.stage,
  toRow: p => {
    const stage = (p.commercial_stage ?? '').toLowerCase()
    const cierre = cierreDe(p)
    return {
      title: p.address,
      badge: stage
        ? <PropertyStageBadge stage={stage} className="text-[10px] px-2 py-0.5 whitespace-nowrap" />
        : undefined,
      meta: [
        p.neighborhood && <><MapPin className="h-3 w-3" /> {p.neighborhood}</>,
        p.property_type,
        typeof p.size_m2 === 'number' && `${p.size_m2} m²`,
        cierre && p.sold_date && <><Calendar className="h-3 w-3" /> {formatPickerDate(p.sold_date)}</>,
      ].filter(Boolean) as React.ReactNode[],
      amountLabel: cierre ? 'Cierre' : 'Listado',
      amount: formatPriceUsd(cierre ?? p.asking_price),
    }
  },
  toComparable: mapPropertyToComparable,
  emptyTitle: 'No tenés propiedades cargadas todavía.',
  emptyFiltered: 'Ninguna propiedad coincide con los filtros.',
}

export function PropertiesPickerModal({ open, onClose, onPick }: Props) {
  return <ComparablePickerModal open={open} onClose={onClose} onPick={onPick} source={fuente} />
}
