'use client'
// Campos chicos que comparten las pantallas de alquiler del wizard y del
// editor: evitan repetir el mismo `Field` + `Input` + conversión en cada dato.
import { useState } from 'react'
import { Field, Input, Textarea } from '@/components/ui/Input'

export function NumField({
  label, hint, value, onChange, step, className, placeholder,
}: {
  label: string
  hint?: string
  value: number | null | undefined
  onChange: (v: number | undefined) => void
  step?: string
  className?: string
  placeholder?: string
}) {
  return (
    <Field label={label} hint={hint} className={className}>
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
