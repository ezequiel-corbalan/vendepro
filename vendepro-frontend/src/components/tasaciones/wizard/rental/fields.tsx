'use client'
// Campos chicos que comparten las pantallas de alquiler del wizard y del
// editor: evitan repetir el mismo `Field` + `Input` + conversión en cada dato.
import { useState, type ReactNode } from 'react'
import { ChevronDown, ChevronRight, Pencil, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Text } from '@/components/ui/Typography'
import { Field, Input, Textarea } from '@/components/ui/Input'

export function NumField({
  label, hint, value, onChange, step, className, placeholder, error,
}: {
  label: string
  hint?: string
  error?: string
  value: number | null | undefined
  onChange: (v: number | undefined) => void
  step?: string
  className?: string
  placeholder?: string
}) {
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      <Input
        type="number" min={0} step={step} placeholder={placeholder}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    </Field>
  )
}

export function TextField({
  label, hint, value, onChange, className, placeholder, type = 'text',
}: {
  label: string
  hint?: string
  value: string | null | undefined
  onChange: (v: string | undefined) => void
  className?: string
  placeholder?: string
  type?: 'text' | 'date' | 'url'
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <Input type={type} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </Field>
  )
}

export function AreaField({
  label, hint, value, onChange, className, rows = 3, placeholder,
}: {
  label: string
  hint?: string
  value: string | null | undefined
  onChange: (v: string | undefined) => void
  className?: string
  rows?: number
  placeholder?: string
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <Textarea rows={rows} placeholder={placeholder} value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
    </Field>
  )
}

/** Lista de textos, uno por renglón. */
export function LinesField({
  label, hint, value, onChange, className, rows = 3,
}: {
  label: string
  hint?: string
  value: string[] | undefined
  onChange: (v: string[] | undefined) => void
  className?: string
  rows?: number
}) {
  // El texto se guarda tal cual se escribe (con renglones vacíos mientras se
  // tipea); hacia afuera sale la lista limpia.
  const [raw, setRaw] = useState(() => (value ?? []).join('\n'))
  return (
    <Field label={label} hint={hint ?? 'Uno por renglón.'} className={className}>
      <Textarea
        rows={rows}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value)
          const lines = e.target.value.split('\n').map((l) => l.trim()).filter(Boolean)
          onChange(lines.length ? lines : undefined)
        }}
      />
    </Field>
  )
}

/** Sección plegada: lo opcional no estorba, y el resumen dice qué tiene cargado. */
export function MoreFields({ title, summary, children }: { title: string; summary?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <section className="rounded-card border border-gray-200">
      <Button
        variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}
        className="h-auto w-full justify-start gap-3 whitespace-normal px-4 py-3 text-left"
        icon={open ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
      >
        <span className="min-w-0">
          <Text as="span" size="sm" weight="semibold" className="block">{title}</Text>
          {summary && <Text as="span" size="xs" tone="muted" className="block">{summary}</Text>}
        </span>
      </Button>
      {open && <div className="space-y-6 border-t border-gray-100 p-4">{children}</div>}
    </section>
  )
}

/** Texto que arma el sistema, con la opción de escribir uno propio. */
export function AutoText({
  title, auto, custom, emptyHint, onEdit, onReset, children,
}: {
  title: string
  /** Lo que va a salir si nadie lo escribe. */
  auto: ReactNode | null
  /** true si el asesor escribió su versión. */
  custom: boolean
  emptyHint: string
  onEdit: () => void
  onReset: () => void
  children: ReactNode
}) {
  return (
    <section className="space-y-3 rounded-card border border-gray-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Text size="sm" weight="semibold">{title}</Text>
        {custom ? (
          <Button variant="ghost" size="sm" onClick={onReset} icon={<RotateCcw className="h-4 w-4" />}>Volver al automático</Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={onEdit} icon={<Pencil className="h-4 w-4" />}>Escribirlo yo</Button>
        )}
      </div>
      {custom ? children : auto ?? <Text size="sm" tone="muted">{emptyHint}</Text>}
    </section>
  )
}
