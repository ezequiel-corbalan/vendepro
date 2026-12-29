'use client'
import type { ReactNode } from 'react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button } from '@/components/ui/Button'
import { Heading, Text } from '@/components/ui/Typography'
import type { AppraisalOperationType } from '../../renderer/types'
import type { WizardState } from '../use-wizard-form'
import { TemplateSelect } from './TemplateSelect'
import { Alert } from '@/components/ui/Alert'
import { expressChecks, type ReportContext } from './express-checks'

interface Props {
  state: WizardState
  onSetOperation: (op: AppraisalOperationType) => void
  onSelectTemplate: (id: string | null) => void
  /** Las mismas secciones del paso a paso, todas a la vista. */
  property: ReactNode
  comparables: ReactNode
  value: ReactNode
  publishing: boolean
  onPublish: (publishPublic: boolean) => void
  /** Plantilla y marca: para avisar cómo va a salir el informe. */
  report?: ReportContext
}

const SECTION = 'space-y-4 border-b border-gray-100 p-5'

/** La tasación entera en una pantalla. Comparte el estado con el paso a paso. */
export function ExpressForm({
  state, onSetOperation, onSelectTemplate, property, comparables, value, publishing, onPublish, report,
}: Props) {
  const { blocking, advice, invalid, warnings } = expressChecks(state, report)
  return (
    <>
      <section className={SECTION}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Text size="sm" weight="medium" className="block">¿Qué vas a tasar?</Text>
            <SegmentedControl
              options={[{ value: 'venta', label: 'Venta' }, { value: 'alquiler', label: 'Alquiler' }]}
              value={state.operation_type}
              onChange={(v) => onSetOperation(v as AppraisalOperationType)}
            />
          </div>
          <TemplateSelect
            operation={state.operation_type} selectedId={state.template_id}
            onSelect={onSelectTemplate} onSetOperation={onSetOperation}
          />
        </div>
      </section>
      <section className={SECTION}>
        <Heading level={3}>La propiedad</Heading>
        {property}
      </section>
      <section className={SECTION}>{comparables}</section>
      <section className={SECTION}>{value}</section>
      {warnings.length > 0 && (
        <div className="space-y-2 border-b border-gray-100 p-5">
          {warnings.map((w) => <Alert key={w} tone="warning">{w}</Alert>)}
        </div>
      )}
      <footer className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          {invalid.length > 0 && <Text size="sm" tone="danger">{`Para guardar corregí: ${invalid.join(', ')}.`}</Text>}
          {blocking.length > 0 && <Text size="sm">{`Para publicar falta: ${blocking.join(', ')}.`}</Text>}
          {advice.length > 0 && <Text size="sm" tone="muted">{`Conviene completar: ${advice.join(', ')}.`}</Text>}
          {blocking.length === 0 && advice.length === 0 && invalid.length === 0 && <Text size="sm" tone="muted">Los datos están completos. Al publicar ves el informe antes de mandarlo.</Text>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button variant="outline" onClick={() => onPublish(false)} loading={publishing} disabled={!state.property.address.trim() || invalid.length > 0}>
            Guardar borrador
          </Button>
          <Button onClick={() => onPublish(true)} loading={publishing} disabled={blocking.length > 0 || invalid.length > 0}>Publicar</Button>
        </div>
      </footer>
    </>
  )
}
