import { formatNumber } from '@/lib/rental-appraisal-math'
import type { SaleMarket } from '@/lib/sale-report'
import { ACCENT, BRAND } from '../rental/rental-ui'

/**
 * Dónde queda la propiedad en USD/m²: una fila de puntos para lo publicado,
 * otra para lo vendido y una línea con la propiedad. Cada fila lleva su nombre,
 * así se entiende también impresa en blanco y negro.
 */
export function MarketPosition({ market, compact = false }: { market: SaleMarket; compact?: boolean }) {
  const { publishedPerM2, soldPerM2, ownPerM2 } = market
  const all = [...publishedPerM2, ...soldPerM2]
  if (!ownPerM2 || all.length < 3) return null
  const lo = Math.min(...all, ownPerM2), hi = Math.max(...all, ownPerM2)
  if (hi === lo) return null
  const x = (v: number) => 4 + ((v - lo) / (hi - lo)) * 92
  const own = x(ownPerM2)
  const rows = [
    { label: 'Publicadas', values: publishedPerM2, sold: false },
    { label: 'Vendidas', values: soldPerM2, sold: true },
  ].filter((r) => r.values.length > 0)
  // El cartel se apoya hacia adentro para no salirse de la tarjeta.
  const shift = own < 22 ? '-12%' : own > 78 ? '-88%' : '-50%'

  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-x-3 text-sm" role="img"
      aria-label={`Valor por m²: tu propiedad, USD ${formatNumber(ownPerM2)}; las comparables, de USD ${formatNumber(Math.min(...all))} a USD ${formatNumber(Math.max(...all))}`}>
      <div className={compact ? 'pt-9' : 'pt-11'}>
        {rows.map((r) => <p key={r.label} className="flex h-9 items-center font-medium text-ink">{r.label}</p>)}
      </div>
      <div className="relative">
        <p className="absolute top-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold text-white"
          style={{ left: `${own}%`, transform: `translateX(${shift})`, backgroundColor: BRAND }}>
          {`Tu propiedad · USD ${formatNumber(ownPerM2)}`}
        </p>
        <span className="absolute bottom-6 top-6 w-0.5" style={{ left: `${own}%`, backgroundColor: BRAND }} aria-hidden />
        <div className={compact ? 'pt-9' : 'pt-11'}>
          {rows.map((r) => (
            <div key={r.label} className="relative h-9">
              <span className="absolute inset-x-0 top-1/2 h-px bg-gray-300" aria-hidden />
              {r.values.map((v, i) => (
                <span key={i} title={`USD ${formatNumber(v)} por m²`}
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ring-2 ring-[#f4f4f4]"
                  style={{ left: `${x(v)}%`, borderColor: r.sold ? ACCENT : '#6b7280', backgroundColor: r.sold ? ACCENT : '#fff' }} />
              ))}
            </div>
          ))}
        </div>
        <div className="flex h-6 items-end justify-between text-xs text-gray-600">
          <span>{`USD ${formatNumber(lo)} / m²`}</span><span>{`USD ${formatNumber(hi)} / m²`}</span>
        </div>
      </div>
    </div>
  )
}
