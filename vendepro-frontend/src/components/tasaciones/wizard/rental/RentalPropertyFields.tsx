'use client'
import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui/Typography'
import { apiFetch } from '@/lib/api'
import type { AppraisalRentalData } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'
import { NumField, TextField, LinesField } from './fields'

/** Pesos con los que se pondera la superficie en alquiler si la tasación no trae otros. */
export const RENTAL_SURFACE_WEIGHTS = { covered: 1, semi: 0.33, uncovered: 0.25 }

interface Props {
  property: WizardState['property']
  rental: AppraisalRentalData
  contactName: string | null
  leadId: string | null
  onPatchProperty: (patch: Partial<WizardState['property']>) => void
  onPatchRental: (patch: Partial<AppraisalRentalData>) => void
  onSetContactName: (name: string | null) => void
  /** Panel angosto del editor: como mucho dos columnas. */
  compact?: boolean
}

const pct = (n: number) => Math.round(n * 100)

/**
 * Datos de la propiedad que sólo pide una tasación de alquiler. Va debajo del
 * formulario común de "Propiedad" (dirección, barrio, tipo y metros).
 */
export function RentalPropertyFields({
  property, rental, contactName, leadId, onPatchProperty, onPatchRental, onSetContactName, compact,
}: Props) {
  const weights = rental.surface_weights ?? RENTAL_SURFACE_WEIGHTS
  const [ficha, setFicha] = useState<any | null>(null)

  // La ficha que completó el propietario (o el asesor) para este lead.
  useEffect(() => {
    if (!leadId) { setFicha(null); return }
    let cancelled = false
    apiFetch('properties', `/fichas?lead_id=${leadId}`)
      .then((r) => r.json() as Promise<any>)
      .then((list) => { if (!cancelled) setFicha(Array.isArray(list) && list.length > 0 ? list[0] : null) })
      .catch(() => { /* sin ficha: se carga a mano */ })
    return () => { cancelled = true }
  }, [leadId])

  // La superficie ponderada la calcula (y la guarda) el formulario de arriba
  // con estos mismos pesos.

  const applyFicha = () => {
    if (!ficha) return
    const covered = ficha.covered_area ?? null
    const semi = ficha.semi_area ?? null
    const uncovered = ficha.uncovered_area ?? null
    const total = covered !== null ? covered + (semi ?? 0) + (uncovered ?? 0) : null
    onPatchProperty({
      ...(ficha.address && !property.address ? { address: ficha.address } : {}),
      ...(ficha.neighborhood && !property.neighborhood ? { neighborhood: ficha.neighborhood } : {}),
      ...(ficha.property_type && !property.property_type ? { property_type: ficha.property_type } : {}),
      ...(covered !== null && property.covered_area == null ? { covered_area: covered } : {}),
      ...(semi !== null && property.semi_area == null ? { semi_area: semi } : {}),
      ...(total !== null && property.total_area == null ? { total_area: total } : {}),
    })
    const age = Number(ficha.age)
    onPatchRental({
      ...(ficha.unit && !rental.unit ? { unit: ficha.unit } : {}),
      ...(ficha.rooms && !rental.rooms ? { rooms: ficha.rooms } : {}),
      ...(ficha.bathrooms && !rental.bathrooms ? { bathrooms: ficha.bathrooms } : {}),
      ...(ficha.floor_number && !rental.floor ? { floor: ficha.floor_number } : {}),
      ...(ficha.disposition && !rental.orientation ? { orientation: ficha.disposition } : {}),
      ...(Number.isFinite(age) && age > 0 && !rental.age_years ? { age_years: age } : {}),
    })
    if (ficha.owner_name && !contactName) onSetContactName(ficha.owner_name)
  }

  return (
    <section className={compact ? 'space-y-4' : 'space-y-4 border-t border-gray-100 pt-6'}>
      <div>
        <Heading level={4}>Datos para el alquiler</Heading>
        <Text size="sm" tone="muted">Lo que no completes no aparece en el informe.</Text>
      </div>

      {ficha && (
        <Alert tone="info" title="Este lead tiene una ficha de tasación cargada">
          <Button variant="outline" size="sm" onClick={applyFicha} icon={<FileText className="h-4 w-4" />} className="mt-2">
            Completar con la ficha
          </Button>
        </Alert>
      )}

      <div className={compact ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'}>
        <TextField
          label="Preparada para" className="md:col-span-2" placeholder="Ej.: Propietarios de Calle 1234"
          hint="Sale en la portada. Nunca se publica teléfono ni email."
          value={contactName} onChange={(v) => onSetContactName(v ?? null)}
        />
        <TextField label="Unidad" placeholder="Ej.: 707" value={rental.unit} onChange={(unit) => onPatchRental({ unit })} />
        <TextField label="Piso" value={rental.floor} onChange={(floor) => onPatchRental({ floor })} />
        <NumField label="Ambientes" value={rental.rooms} onChange={(rooms) => onPatchRental({ rooms })} />
        <NumField label="Baños" value={rental.bathrooms} onChange={(bathrooms) => onPatchRental({ bathrooms })} />
        <NumField label="Antigüedad (años)" value={rental.age_years} onChange={(age_years) => onPatchRental({ age_years })} />
        <TextField label="Orientación" value={rental.orientation} onChange={(orientation) => onPatchRental({ orientation })} />
        <TextField label="Cochera" placeholder="Ej.: 1 fija cubierta" value={rental.parking} onChange={(parking) => onPatchRental({ parking })} />
        <TextField label="Mascotas" placeholder="Ej.: Se aceptan" value={rental.pets} onChange={(pets) => onPatchRental({ pets })} />
        <LinesField
          label="Amenities" className="md:col-span-2" rows={2}
          value={rental.amenities} onChange={(amenities) => onPatchRental({ amenities })}
        />
      </div>

      <div className={compact ? 'grid grid-cols-1 gap-4 md:grid-cols-2' : 'grid grid-cols-1 gap-4 md:grid-cols-3'}>
        <NumField
          label="Semicubierta cuenta al (%)" value={pct(weights.semi)}
          onChange={(v) => onPatchRental({ surface_weights: { ...weights, semi: (v ?? 0) / 100 } })}
        />
        <NumField
          label="Descubierta cuenta al (%)" value={pct(weights.uncovered)}
          onChange={(v) => onPatchRental({ surface_weights: { ...weights, uncovered: (v ?? 0) / 100 } })}
        />
      </div>
    </section>
  )
}
