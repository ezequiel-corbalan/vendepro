'use client'
import { Field } from '@/components/ui/Input'
import { Heading, Text } from '@/components/ui/Typography'
import ImageUpload from '@/components/landings/ImageUpload'
import { autoContactName } from '@/lib/rental-appraisal-texts'
import type { AppraisalRentalData } from '../../renderer/types'
import { NumField, TextField, LinesField, MoreFields } from './fields'

/** Pesos con los que se pondera la superficie en alquiler si la tasación no trae otros. */
export const RENTAL_SURFACE_WEIGHTS = { covered: 1, semi: 0.33, uncovered: 0.25 }

interface Props {
  address: string
  rental: AppraisalRentalData
  contactName: string | null
  onPatchRental: (patch: Partial<AppraisalRentalData>) => void
  onSetContactName: (name: string | null) => void
  /** Foto de portada. Sin `onSetCover` el campo no se muestra. */
  coverUrl?: string | null
  onSetCover?: (url: string | null) => void
  /** Panel angosto del editor: como mucho dos columnas. */
  compact?: boolean
}

const pct = (n: number) => Math.round(n * 100)

/**
 * Datos de la propiedad que sólo pide una tasación de alquiler. Va debajo del
 * formulario común de "Propiedad" (dirección, barrio, tipo y metros).
 */
export function RentalPropertyFields({
  address, rental, contactName, onPatchRental, onSetContactName, coverUrl, onSetCover, compact,
}: Props) {
  const weights = rental.surface_weights ?? RENTAL_SURFACE_WEIGHTS
  const two = 'grid grid-cols-1 gap-4 md:grid-cols-2'
  return (
    <section className={compact ? 'space-y-4' : 'space-y-4 border-t border-gray-100 pt-6'}>
      <Heading level={4}>Datos para el alquiler</Heading>

      <div className={compact ? two : 'grid grid-cols-1 gap-4 md:grid-cols-3'}>
        <TextField label="Unidad" placeholder="Ej.: 707" value={rental.unit} onChange={(unit) => onPatchRental({ unit })} />
        <NumField label="Ambientes" value={rental.rooms} onChange={(rooms) => onPatchRental({ rooms })} />
        <NumField label="Baños" value={rental.bathrooms} onChange={(bathrooms) => onPatchRental({ bathrooms })} />
      </div>

      {onSetCover && (
        <Field label="Foto de portada">
          <ImageUpload key={coverUrl ?? 'sin-foto'} value={coverUrl ?? ''} onChange={(url) => onSetCover(url || null)} />
        </Field>
      )}

      <MoreFields
        title="Más datos de la propiedad (opcional)"
        summary="Destinatario, piso, antigüedad, orientación, cochera, mascotas, amenities y pesos de superficie."
      >
        <Text size="sm" tone="muted">Lo que no completes no aparece en el informe.</Text>
        <div className={two}>
          <TextField
            label="Preparada para" className="md:col-span-2" placeholder={autoContactName(address) ?? 'Ej.: Propietarios de Calle 1234'}
            hint="Si lo dejás vacío sale “Propietarios de” y la dirección. Nunca se publica teléfono ni email."
            value={contactName} onChange={(v) => onSetContactName(v ?? null)}
          />
          <TextField label="Piso" value={rental.floor} onChange={(floor) => onPatchRental({ floor })} />
          <NumField label="Antigüedad (años)" value={rental.age_years} onChange={(age_years) => onPatchRental({ age_years })} />
          <TextField label="Orientación" value={rental.orientation} onChange={(orientation) => onPatchRental({ orientation })} />
          <TextField label="Cochera" placeholder="Ej.: 1 fija cubierta" value={rental.parking} onChange={(parking) => onPatchRental({ parking })} />
          <TextField label="Mascotas" placeholder="Ej.: Se aceptan" value={rental.pets} onChange={(pets) => onPatchRental({ pets })} />
          <LinesField label="Amenities" rows={2} value={rental.amenities} onChange={(amenities) => onPatchRental({ amenities })} />
          <NumField
            label="Semicubierta cuenta al (%)" value={pct(weights.semi)}
            onChange={(v) => onPatchRental({ surface_weights: { ...weights, semi: (v ?? 0) / 100 } })}
          />
          <NumField
            label="Descubierta cuenta al (%)" value={pct(weights.uncovered)}
            onChange={(v) => onPatchRental({ surface_weights: { ...weights, uncovered: (v ?? 0) / 100 } })}
          />
        </div>
      </MoreFields>
    </section>
  )
}
