// Piezas compartidas por las páginas del informe de alquiler.
// Composición: título grande en una tarjeta gris, tarjetas redondeadas y un
// solo número protagonista por página. Colores y tipografía: los de la marca
// de la organización que ya usa el renderer (--brand-color / --brand-accent-color).
//
// Regla de oro: si falta un dato, la fila o la tarjeta NO se dibuja.
import type { ReactNode } from 'react'
import type { AppraisalContext } from '../../types'

export const BRAND = 'var(--brand-color, #ff007c)'
export const ACCENT = 'var(--brand-accent-color, #e17a2a)'

export type BlockAttrs = { [key: `data-${string}`]: string | undefined }

export function text(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

/** Texto multilínea (una idea por renglón) → lista limpia, sin viñetas a mano. */
export function splitLines(v: unknown): string[] {
  if (typeof v !== 'string') return []
  return v.split(/\r?\n/).map((l) => l.replace(/^\s*[-•*·]\s*/, '').trim()).filter(Boolean)
}

/** '2026-12-15' o ISO → '15/12/2026'. Sin fecha válida: null. */
export function formatDate(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : null
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** "Calle 1234, unidad 707" */
export function addressWithUnit(a: AppraisalContext): string {
  const unit = text(a.rental?.unit)
  return unit ? `${a.property_address}, unidad ${unit}` : a.property_address
}

interface PageProps {
  attrs: BlockAttrs
  title: string
  subtitle?: string | null
  appraisal: AppraisalContext
  children: ReactNode
}

/** Una página del informe: en el PDF, cada una arranca en una hoja A4 nueva. */
export function ReportPage({ attrs, title, subtitle, appraisal, children }: PageProps) {
  const orgName = text(appraisal.org?.name)
  return (
    <section
      {...attrs}
      data-block-page-break="true"
      className="bg-white px-4 py-8 sm:px-8 sm:py-10 print:px-0 print:py-0"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-4">
        <header className="rounded-3xl bg-[#f2f2f2] px-6 py-6 sm:px-8">
          <h2
            className="max-w-[16ch] font-poppins text-3xl font-bold leading-[1.05] sm:text-4xl"
            style={{ color: BRAND }}
          >
            {title}
          </h2>
          {subtitle && <p className="mt-2 text-sm text-gray-600">{subtitle}</p>}
        </header>
        {children}
        {orgName && (
          <p className="pt-2 text-center text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: BRAND }}>
            {orgName}
          </p>
        )}
      </div>
    </section>
  )
}

/** Tarjeta protagonista (fondo de marca). */
export function HeroCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl px-6 py-6 text-white sm:px-8 ${className}`} style={{ backgroundColor: BRAND }}>
      {children}
    </div>
  )
}

export function SoftCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-[#f2f2f2] px-5 py-5 sm:px-6 ${className}`}>{children}</div>
}

/** Recuadro con borde del color de acento (lecturas, cierres, checklist). */
export function OutlineCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl border-2 bg-white px-5 py-5 sm:px-6 ${className}`} style={{ borderColor: ACCENT }}>
      {children}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="px-2 pt-2 font-poppins text-lg font-bold" style={{ color: BRAND }}>
      {children}
    </h3>
  )
}

/** Lista numerada: círculo de marca + título + texto. */
export function NumberedList({ items }: { items: Array<{ title: string; body: string }> }) {
  return (
    <ol className="flex flex-col gap-4 px-2">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-4">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white"
            style={{ backgroundColor: BRAND }}
          >
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-ink">{it.title}</p>
            <p className="text-sm text-gray-600">{it.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
