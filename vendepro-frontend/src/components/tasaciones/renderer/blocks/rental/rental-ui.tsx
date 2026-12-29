// Piezas compartidas por las páginas del informe de alquiler.
// Composición: título grande en una tarjeta gris, tarjetas redondeadas y un
// solo número protagonista por página. Colores y tipografía: los de la marca
// de la organización que ya usa el renderer (--brand-color / --brand-accent-color).
//
// Regla de oro: si falta un dato, la fila o la tarjeta NO se dibuja.
import { Children, Fragment, isValidElement, type ReactNode } from 'react'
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
  /** Reemplaza el pie con el nombre de la organización (ej.: franja legal). */
  footer?: ReactNode
  children: ReactNode
}

/** Una página del informe: en el PDF, cada una ocupa una hoja A4 completa. */
export function ReportPage({ attrs, title, subtitle, appraisal, footer, children }: PageProps) {
  return (
    <section
      {...attrs}
      data-rental-page="true"
      data-block-page-break="true"
      className="bg-white px-4 py-8 sm:px-12 sm:py-10 print:px-12 print:pb-7 print:pt-0"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 print:max-w-none print:gap-[13px]">
        <header className="rounded-[28px] bg-[#f4f4f4] px-6 py-7 sm:px-9 print:pt-9">
          <h2
            className="max-w-[17ch] text-balance font-poppins text-3xl font-bold leading-[1.08] sm:text-[2.35rem]"
            style={{ color: BRAND }}
          >
            {title}
          </h2>
          {subtitle && <p className="mt-3 text-sm text-gray-600 sm:text-[0.95rem]">{subtitle}</p>}
        </header>
        {withSpacers(children)}
        {footer ?? <OrgFooter name={text(appraisal.org?.name)} />}
      </div>
    </section>
  )
}

function flatten(children: ReactNode): ReactNode[] {
  return Children.toArray(children).flatMap((c) =>
    isValidElement<{ children?: ReactNode }>(c) && c.type === Fragment ? flatten(c.props.children) : [c])
}

/**
 * Separadores que sólo existen al imprimir: se estiran hasta un tope si sobra
 * hoja y se achican a cero si el contenido es mucho, así la página entra en una
 * A4 sin quedar apretada arriba ni pasarse por el pie.
 */
function withSpacers(children: ReactNode): ReactNode {
  return flatten(children).map((c, i) => (
    <Fragment key={i}>
      <span aria-hidden className="hidden max-h-[18px] flex-1 print:-mt-[13px] print:block" />
      {c}
    </Fragment>
  ))
}

/** Pie con el nombre de la organización. "Nombre | Bajada" sale en dos colores. */
function OrgFooter({ name }: { name: string | null }) {
  if (!name) return null
  const [main, ...rest] = name.split('|').map((p) => p.trim()).filter(Boolean)
  return (
    <p className="mt-auto pt-3 text-center text-[11px] font-semibold uppercase tracking-wide text-ink">
      <span style={{ color: BRAND }}>{main}</span>
      {rest.length > 0 && <span className="font-normal">{` | ${rest.join(' | ')}`}</span>}
    </p>
  )
}

/** Franja legal a todo el ancho, al pie de la hoja. */
export function LegalStrip({ children }: { children: ReactNode }) {
  return (
    <p className="-mx-4 -mb-8 mt-auto bg-[#ebebeb] px-8 py-6 text-center text-[11px] leading-snug text-gray-600 sm:-mx-12 sm:-mb-10 sm:px-24 print:-mb-7">
      {children}
    </p>
  )
}

/** Tarjeta protagonista (fondo de marca). */
export function HeroCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[28px] px-6 py-7 text-white sm:px-9 ${className}`} style={{ backgroundColor: BRAND }}>
      {children}
    </div>
  )
}

export function SoftCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[24px] bg-[#f4f4f4] px-5 py-5 sm:px-7 ${className}`}>{children}</div>
}

/** Recuadro con borde del color de acento (lecturas, cierres, checklist). */
export function OutlineCard({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-[24px] border-2 bg-white px-5 py-5 sm:px-7 ${className}`} style={{ borderColor: ACCENT }}>
      {children}
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h3 className="px-2 pt-1 font-poppins text-xl font-bold sm:px-4" style={{ color: BRAND }}>
      {children}
    </h3>
  )
}

/** Tabla de dos columnas "concepto / valor", con una línea entre filas. */
export function RowsTable({ rows }: { rows: Array<{ label: string; value: string }> }) {
  // Con muchas filas pasan a dos columnas, para que la página siga entrando en
  // una hoja sin achicar la letra. Los valores largos ocupan el renglón entero.
  const dense = rows.length > 9
  return (
    <dl className={`px-2 sm:px-4 ${dense ? 'sm:grid sm:grid-flow-row-dense sm:grid-cols-2 sm:gap-x-8' : ''}`}>
      {rows.map((row) => {
        const wide = dense && row.value.length > 18
        const cols = dense && !wide ? 'sm:grid-cols-[1fr_auto]' : dense ? 'sm:grid-cols-[9rem_1fr]' : 'sm:grid-cols-[45%_1fr]'
        return (
          <div
            key={row.label}
            className={`grid grid-cols-[9rem_1fr] gap-4 border-b border-gray-200 text-sm sm:text-[0.95rem] ${cols} ${wide ? 'sm:col-span-2' : ''} ${dense ? 'py-2.5' : 'py-3'}`}
          >
            <dt className="font-medium text-ink">{row.label}</dt>
            <dd className="font-semibold text-ink">{row.value}</dd>
          </div>
        )
      })}
    </dl>
  )
}

/** Casillero para listas de tareas o documentación. */
export function CheckItem({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-center gap-3 text-sm font-medium text-ink sm:text-[0.95rem]">
      <span className="h-4 w-4 shrink-0 rounded border-2" style={{ borderColor: BRAND }} />
      <span>{children}</span>
    </li>
  )
}

/** Números grandes en fila, dentro de una tarjeta de marca. */
export function StatsRow({ stats }: { stats: Array<{ value: string; label: string }> }) {
  const cols = stats.length === 1 ? '' : stats.length === 2 ? 'sm:grid-cols-2' : stats.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
  return (
    <div className={`grid grid-cols-1 gap-5 text-center ${cols}`}>
      {stats.map((s) => (
        <div key={s.label}>
          <p className="font-poppins text-4xl font-bold leading-none">{s.value}</p>
          <p className="mx-auto mt-3 max-w-[18ch] text-sm font-medium">{s.label}</p>
        </div>
      ))}
    </div>
  )
}

/** Lista numerada: círculo de marca + título + texto. */
export function NumberedList({ items }: { items: Array<{ title: string; body: string }> }) {
  return (
    <ol className="flex flex-col gap-5 px-2 sm:px-4">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-4">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold text-white"
            style={{ backgroundColor: BRAND }}
          >
            {i + 1}
          </span>
          <div className="min-w-0">
            <p className="text-base font-semibold text-ink">{it.title}</p>
            <p className="text-sm text-gray-600 sm:text-[0.95rem]">{it.body}</p>
          </div>
        </li>
      ))}
    </ol>
  )
}
