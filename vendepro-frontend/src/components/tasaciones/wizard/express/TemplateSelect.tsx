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

type Listed = { id: string; name?: string; is_system?: boolean; blocks?: unknown; created_at?: string | null }

/** Una plantilla sin bloques da un informe sin contenido. */
export const isEmptyTemplate = (t: { blocks?: unknown }) => Array.isArray(t.blocks) && t.blocks.length === 0

/**
 * La última que usó para esta operación; si no, la primera propia; si no, la
 * primera del sistema. Una plantilla vacía nunca queda elegida sola: se puede
 * elegir a mano, pero el informe saldría sin las secciones.
 */
export function pickTemplate(list: Listed[], last: string | null): string | null {
  const usable = list.filter((t) => !isEmptyTemplate(t))
  return (usable.find((t) => t.id === last) ?? usable.find((t) => !t.is_system) ?? usable[0] ?? list[0])?.id ?? null
}

const dateOf = (iso?: string | null) => {
  const [y, m, d] = (iso ?? '').slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}/${y}` : null
}

/**
 * Nombre con el que se muestra cada plantilla. Si dos se llaman igual se les
 * agrega la fecha de creación (y un número si también coincide); a una vacía,
 * que no tiene contenido.
 */
export function templateLabels(list: Listed[]): Map<string, string> {
  const key = (t: Listed) => (t.name ?? '').trim().toLowerCase()
  const count = new Map<string, number>()
  for (const t of list) count.set(key(t), (count.get(key(t)) ?? 0) + 1)
  const seen = new Map<string, number>()
  const labels = new Map<string, string>()
  for (const t of list) {
    const extra: string[] = []
    if ((count.get(key(t)) ?? 0) > 1) {
      const date = dateOf(t.created_at)
      const base = `${key(t)}|${date}`
      const n = (seen.get(base) ?? 0) + 1
      seen.set(base, n)
      extra.push([date ? `creada el ${date}` : null, n > 1 || !date ? `n.º ${n}` : null].filter(Boolean).join(', '))
    }
    if (isEmptyTemplate(t)) extra.push('vacía')
    labels.set(t.id, extra.length ? `${t.name ?? ''} (${extra.join(' · ')})` : t.name ?? '')
  }
  return labels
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
  const labels = templateLabels(list)
  const selected = list.find((t) => t.id === selectedId)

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
      hint={selected && isEmptyTemplate(selected) ? 'Esta plantilla no tiene contenido: el informe sale sin las secciones. Elegí otra o completala en Plantillas.' : undefined}
    >
      <Select value={selectedId ?? ''} disabled={!all} onChange={(e) => onSelect(e.target.value || null)}>
        {!selectedId && <option value="">{all ? 'Sin plantillas' : 'Cargando…'}</option>}
        {list.map((t) => <option key={t.id} value={t.id}>{labels.get(t.id)}</option>)}
      </Select>
    </Field>
  )
}
