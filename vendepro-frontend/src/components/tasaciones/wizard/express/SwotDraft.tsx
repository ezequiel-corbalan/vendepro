'use client'
import { useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Field, Textarea } from '@/components/ui/Input'
import { useToast } from '@/components/ui/Toast'
import { draftAppraisalSwot } from '../../shared/api'
import type { WizardState } from '../use-wizard-form'

type Details = WizardState['details']
const KEYS = ['strengths', 'weaknesses', 'opportunities', 'threats'] as const
type Draft = Partial<Record<(typeof KEYS)[number], string>>

/**
 * Qué campos completa un borrador nuevo: los vacíos y los que siguen igual al
 * borrador anterior. Lo que el asesor escribió o corrigió no se pisa.
 */
export function mergeDraft(details: Details, draft: Draft, previous: Draft): { patch: Draft; kept: number } {
  const patch: Draft = {}
  let kept = 0
  for (const k of KEYS) {
    const text = draft[k]
    if (!text) continue
    const current = details[k]?.trim()
    if (!current || current === previous[k]) patch[k] = text
    else kept++
  }
  return { patch, kept }
}

const LABELS: Record<(typeof KEYS)[number], { venta: string; alquiler: string }> = {
  strengths: { venta: 'Fortalezas', alquiler: 'A favor' },
  weaknesses: { venta: 'Debilidades', alquiler: 'A tener en cuenta' },
  opportunities: { venta: 'Oportunidades', alquiler: 'Oportunidades' },
  threats: { venta: 'Amenazas', alquiler: 'Amenazas' },
}

/**
 * Cuadros que el borrador no pudo completar y siguen vacíos. La IA sólo redacta
 * lo que dicen las notas: si no hablan de eso, el cuadro queda vacío.
 */
export function unfilledAfterDraft(details: Details, draft: Draft, operation: 'venta' | 'alquiler'): string[] {
  const keys = operation === 'alquiler' ? KEYS.slice(0, 2) : KEYS
  return keys.filter((k) => !draft[k] && !details[k]?.trim()).map((k) => LABELS[k][operation])
}

interface Props {
  operation: 'venta' | 'alquiler'
  property: WizardState['property']
  rooms?: number | null
  ageYears?: number | null
  notes: string
  onNotes: (v: string) => void
  details: Details
  onPatchDetails: (patch: Partial<Details>) => void
}

/** Notas de la visita → FODA redactado. El asesor lo revisa y lo corrige. */
export function SwotDraft({ operation, property, rooms, ageYears, notes, onNotes, details, onPatchDetails }: Props) {
  const [busy, setBusy] = useState(false)
  const previous = useRef<Draft>({})
  const [unfilled, setUnfilled] = useState<string[]>([])
  const { toast } = useToast()

  const run = async () => {
    setBusy(true)
    try {
      const swot = await draftAppraisalSwot({
        operation, notes,
        property: {
          neighborhood: property.neighborhood, property_type: property.property_type,
          covered_area: property.covered_area, total_area: property.total_area, rooms, age_years: ageYears,
        },
      })
      const draft: Draft = {}
      // En alquiler el informe sólo lleva "A favor" y "A tener en cuenta".
      for (const k of operation === 'alquiler' ? KEYS.slice(0, 2) : KEYS) {
        if (swot[k]?.length) draft[k] = swot[k].join('\n')
      }
      const { patch, kept } = mergeDraft(details, draft, previous.current)
      previous.current = { ...previous.current, ...patch }
      onPatchDetails(patch)
      setUnfilled(unfilledAfterDraft(details, draft, operation))
      toast(kept > 0 ? 'Listo. Lo que ya habías escrito quedó como estaba.' : 'Listo, revisalo antes de publicar.')
    } catch (e: any) {
      toast(e?.message ?? 'No se pudo redactar', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-3">
      <Field label="Notas de la visita" hint="Escribilas como te salgan. Sólo las usamos para redactar: no salen en el informe.">
        <Textarea
          rows={3} value={notes} onChange={(e) => onNotes(e.target.value)}
          placeholder="Ej.: muy luminoso, cocina reciclada, baño original, sin cochera, expensas bajas"
        />
      </Field>
      <Button variant="outline" onClick={run} loading={busy} disabled={notes.trim().length < 10} icon={<Sparkles className="h-4 w-4" />}>
        {operation === 'alquiler' ? 'Redactar a favor y a tener en cuenta' : 'Redactar el FODA'}
      </Button>
      {unfilled.length > 0 && (
        <Alert tone="warning" title={unfilled.length === 1 ? `${unfilled[0]} quedó sin completar` : `Quedaron sin completar: ${unfilled.join(', ')}`}>
          Las notas no dicen nada sobre eso y no inventamos datos. Sumalo a las notas y volvé a redactar, o escribilo a mano.
        </Alert>
      )}
    </div>
  )
}
