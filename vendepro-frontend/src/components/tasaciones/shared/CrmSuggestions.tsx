'use client'
import { useEffect, useState } from 'react'
import { Database } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Choice'
import { Text } from '@/components/ui/Typography'
import { formatMoney } from '@/lib/rental-appraisal-math'
import {
  crmRef, rowFromCrm, suggestCrmComparables, type ComparableRowData, type CrmComparable, type CrmComparableQuery,
} from './crm-comparables'

interface Props {
  query: CrmComparableQuery
  /** `crm_ref` de los comparables ya sumados. */
  selected: string[]
  onAdd: (row: ComparableRowData) => void
  onRemove: (ref: string) => void
}

const WAIT_MS = 500

function metaOf(c: CrmComparable): string {
  const area = c.covered_area ? `${c.covered_area} m² cubiertos` : c.total_area ? `${c.total_area} m²` : null
  const [y, m] = (c.closed_at ?? '').split('-')
  return [c.neighborhood, area, c.rooms ? `${c.rooms} amb.` : null, y && m ? `cerró ${m}/${y}` : null].filter(Boolean).join(' · ')
}

/** Comparables parecidos que la inmobiliaria ya tiene: el asesor sólo tilda. */
export function CrmSuggestions({ query, selected, onAdd, onRemove }: Props) {
  const [items, setItems] = useState<CrmComparable[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const { operation, neighborhood, covered_area, total_area } = query
  // Sin ningún dato de la propiedad no hay con qué comparar.
  const ready = !!(neighborhood?.trim() || covered_area || total_area)
  const key = JSON.stringify(query)

  useEffect(() => {
    if (!ready) { setItems(null); setError(null); return }
    let cancelled = false
    setLoading(true)
    const t = setTimeout(() => {
      suggestCrmComparables(query)
        .then((list) => { if (!cancelled) { setItems(list); setError(null) } })
        .catch((e) => { if (!cancelled) setError(e?.message ?? 'No pudimos buscar en el CRM.') })
        .finally(() => { if (!cancelled) setLoading(false) })
    }, WAIT_MS)
    return () => { cancelled = true; clearTimeout(t) }
  }, [key, ready]) // eslint-disable-line react-hooks/exhaustive-deps

  const venta = operation === 'venta'
  return (
    <Card className="space-y-3">
      <div>
        <Text weight="semibold">
          <Database className="mr-1.5 inline h-4 w-4 text-gray-400" />
          {venta ? 'Vendidas parecidas que ya tenés' : 'Alquileres parecidos que ya tenés'}
        </Text>
        <Text size="sm" tone="muted">
          {venta ? 'Ventas cerradas, ordenadas por barrio, metros y fecha. Si falta el precio de cierre se ve el publicado. Tildá las que sirvan' : 'Ordenados por barrio y metros. Tildá los que sirvan'}
          {'; en el informe la dirección sale sin la altura exacta.'}
        </Text>
      </div>
      {error ? (
        <Alert tone="warning">{error}</Alert>
      ) : !ready ? (
        <Text size="sm" tone="muted">Cargá el barrio o los metros y aparecen acá.</Text>
      ) : items === null ? (
        <Text size="sm" tone="muted">Buscando…</Text>
      ) : items.length === 0 ? (
        <Text size="sm" tone="muted">
          {venta ? 'No hay ventas parecidas cargadas en el CRM.' : 'No hay alquileres parecidos cargados en el CRM.'}
        </Text>
      ) : (
        <ul className={`divide-y divide-gray-100 ${loading ? 'opacity-60' : ''}`}>
          {items.map((c) => {
            const ref = crmRef(c)
            const closed = operation === 'venta' && !!c.closing_price_usd
            const title = c.address ?? c.neighborhood ?? 'Sin dirección'
            return (
              <li key={ref} className="flex min-h-11 items-center gap-3 py-2">
                <Checkbox
                  checked={selected.includes(ref)} aria-label={`Sumar ${title}`}
                  onChange={(on) => (on ? onAdd(rowFromCrm(c, operation, venta)) : onRemove(ref))}
                />
                <div className="min-w-0 flex-1">
                  <Text size="sm" weight="medium" className="truncate">{title}</Text>
                  <Text size="xs" tone="muted">{metaOf(c)}</Text>
                </div>
                <div className="shrink-0 text-right">
                  <Text size="sm" weight="semibold">{formatMoney(closed ? c.closing_price_usd : c.price, c.currency)}</Text>
                  {/* En venta la lista sólo trae operaciones cerradas: si falta
                      el cierre, el precio que se ve es el publicado. */}
                  <Badge tone={closed ? 'success' : venta ? 'warning' : 'neutral'}>
                    {closed ? 'Cierre' : venta ? 'Vendida · sin cierre cargado' : 'Publicado'}
                  </Badge>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}
