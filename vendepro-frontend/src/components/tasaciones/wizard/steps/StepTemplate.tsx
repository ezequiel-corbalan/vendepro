'use client'
import { useEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { pickTemplate, templateLabels, withoutReplacedSystem } from '../express/TemplateSelect'
import { listTemplates } from '../../shared/api'
import { OptionCard } from '@/components/ui/OptionCard'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Text } from '@/components/ui/Typography'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import type { AppraisalOperationType } from '../../renderer/types'

interface Props {
  selectedId: string | null
  onSelect: (id: string | null) => void
  operation: AppraisalOperationType
  /** Sin esto la operación no se puede cambiar (tasación ya creada). */
  onSetOperation?: (op: AppraisalOperationType) => void
}

/** Grilla de la selección de plantilla. Las tres columnas y el gap son los
 *  mismos en carga, error y contenido, así el paso no salta al terminar de
 *  cargar. */
const GRID = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4'

export function StepTemplate({ selectedId, onSelect, operation, onSetOperation }: Props) {
  const [templates, setTemplates] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Al elegir Alquiler se marca sola la plantilla de la organización (o la de
  // sistema). Se puede cambiar; si se vuelve a este paso no se toca lo elegido.
  const autoPick = useRef(false)

  const load = () => {
    setLoading(true)
    setError(null)
    listTemplates({ active: true, operation_type: operation })
      .then((raw) => {
        const list = withoutReplacedSystem(raw)
        setTemplates(list)
        if (autoPick.current && operation === 'alquiler' && list.length > 0) {
          onSelect(pickTemplate(list, null))
        }
        autoPick.current = false
      })
      .catch(() => setError('No se pudieron cargar las plantillas'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [operation]) // eslint-disable-line react-hooks/exhaustive-deps

  const labels = templateLabels(templates)

  return (
    <div className="space-y-4">
      {onSetOperation && (
        <div className="space-y-1.5">
          <Text size="sm" weight="medium" className="block">¿Qué vas a tasar?</Text>
          <SegmentedControl
            options={[{ value: 'venta', label: 'Venta' }, { value: 'alquiler', label: 'Alquiler' }]}
            value={operation}
            onChange={(v) => { autoPick.current = v !== operation; onSetOperation(v as AppraisalOperationType) }}
          />
        </div>
      )}
      <Text size="sm" tone="muted" className="block">
        Elegí una plantilla para pre-cargar los bloques de la tasación, o empezá de cero.
      </Text>

      {error ? (
        // Alert del DS en vez de un ícono + párrafo + botón armados a mano.
        <Alert tone="danger" title={error}>
          <Button variant="outline" size="sm" onClick={load} className="mt-2">
            Reintentar
          </Button>
        </Alert>
      ) : (
        <div className={GRID}>
          {/* "Empezar de cero" es una opción más, no otro tipo de tarjeta: antes
              era un botón centrado con borde punteado, así que la grilla tenía
              dos diseños de card conviviendo. */}
          <OptionCard
            orientation="stack"
            icon={<Plus className="w-5 h-5" />}
            title="Empezar de cero"
            description="Sin bloques pre-cargados"
            selected={selectedId === null}
            onClick={() => onSelect(null)}
          />

          {loading
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="rounded-card border border-gray-200 bg-gray-100 animate-pulse h-32" />
              ))
            : templates.map(t => (
                <OptionCard
                  key={t.id}
                  orientation="stack"
                  title={labels.get(t.id) ?? t.name}
                  description={
                    <>
                      {/* Sin `block`: `line-clamp-2` necesita display:-webkit-box
                          y `block` se lo pisa, así que la descripción no se
                          recortaba y las filas quedaban de distinto alto. */}
                      {t.description && <span className="line-clamp-2">{t.description}</span>}
                      {t.block_count !== undefined && (
                        <span className="block mt-1">{t.block_count} bloques</span>
                      )}
                    </>
                  }
                  selected={selectedId === t.id}
                  onClick={() => onSelect(t.id)}
                />
              ))}
        </div>
      )}
    </div>
  )
}
