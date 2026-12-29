'use client'
import { useEffect, useRef, useState } from 'react'
import { Field, Select } from '@/components/ui/Input'
import { listTemplates } from '../../shared/api'
import type { AppraisalOperationType } from '../../renderer/types'

const storageKey = (op: AppraisalOperationType) => `tasacion:ultima-plantilla:${op}`

export function rememberTemplate(op: AppraisalOperationType, id: string | null) {
  try { if (id) localStorage.setItem(storageKey(op), id) } catch { /* sin storage se elige la primera */ }
}
function lastTemplate(op: AppraisalOperationType): string | null {
  try { return localStorage.getItem(storageKey(op)) } catch { return null }
}

/** La última que usó para esta operación; si no, la primera propia; si no, la primera del sistema. */
export function pickTemplate(list: Array<{ id: string; is_system?: boolean }>, last: string | null): string | null {
  return (list.find((t) => t.id === last) ?? list.find((t) => !t.is_system) ?? list[0])?.id ?? null
}

/**
 * Al elegir plantilla, la copia de la inmobiliaria reemplaza a la de sistema de
 * la que salió: si no, la misma plantilla aparece dos veces en la lista.
 */
export function withoutReplacedSystem<T extends { id: string; is_system?: boolean; parent_template_id?: string | null }>(list: T[]): T[] {
  const replaced = new Set(list.map((t) => t.parent_template_id).filter(Boolean))
  return list.filter((t) => !(t.is_system && replaced.has(t.id)))
}

const opOf = (t: any): AppraisalOperationType => (t.operation_type === 'alquiler' ? 'alquiler' : 'venta')

interface Props {
  operation: AppraisalOperationType
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSetOperation: (op: AppraisalOperationType) => void
}

/** Plantilla ya elegida: se cambia sólo si hace falta. */
export function TemplateSelect({ operation, selectedId, onSelect, onSetOperation }: Props) {
  const [all, setAll] = useState<any[] | null>(null)
  const [error, setError] = useState(false)
  const firstLoad = useRef(true)
  const list = (all ?? []).filter((t) => opOf(t) === operation)

  useEffect(() => {
    listTemplates({ active: true }).then((l) => setAll(withoutReplacedSystem(l))).catch(() => setError(true))
  }, [])

  useEffect(() => {
    if (!all) return
    // Se llegó con una plantilla puntual (?template=): manda su operación.
    const fromUrl = firstLoad.current ? all.find((t) => t.id === selectedId) : null
    firstLoad.current = false
    if (fromUrl && opOf(fromUrl) !== operation) {
      onSetOperation(opOf(fromUrl))
      onSelect(fromUrl.id)
      return
    }
    if (!list.some((t) => t.id === selectedId)) onSelect(pickTemplate(list, lastTemplate(operation)))
  }, [all, operation]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Field
      label="Plantilla del informe"
      error={error ? 'No se pudieron cargar las plantillas. Recargá la página.' : undefined}
    >
      <Select value={selectedId ?? ''} disabled={!all} onChange={(e) => onSelect(e.target.value || null)}>
        {!selectedId && <option value="">{all ? 'Sin plantillas' : 'Cargando…'}</option>}
        {list.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </Select>
    </Field>
  )
}
