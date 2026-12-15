import type { AppraisalContext } from '../../types'
import { formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import {
  ACCENT, BRAND, HeroCard, OutlineCard, ReportPage, plural, text, type BlockAttrs,
} from './rental-ui'
import { rentalMarket } from './RentalValueBlock'

interface Props { data: { title?: string }; appraisal: AppraisalContext; attrs: BlockAttrs }

const COUNT_WORDS: Record<number, string> = { 3: 'tres', 4: 'cuatro', 5: 'cinco', 6: 'seis' }

/** Nombre del portal a partir del link, para "Ver aviso en Zonaprop". */
export function portalName(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const host = new URL(url).hostname.toLowerCase()
    if (host.includes('zonaprop')) return 'Zonaprop'
    if (host.includes('argenprop')) return 'Argenprop'
    if (host.includes('mercadolibre')) return 'Mercado Libre'
    return null
  } catch {
    return null
  }
}

function isHttpUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

/** "Con qué compite tu propiedad" (bloque `comparables_list` en alquiler). */
export function RentalComparablesBlock({ data, appraisal, attrs }: Props) {
  const r = appraisal.rental ?? {}
  const currency = appraisal.currency ?? 'ARS'
  const comparables = (appraisal.comparables ?? []).filter((c) => (c.kind ?? 'publicacion') === 'publicacion')
  if (comparables.length === 0) return null

  const market = rentalMarket(appraisal)
  const recommended = formatMoney(appraisal.prices?.suggested, currency)
  const avgPerM2 = market.hasAverage ? formatNumber(market.avgPerM2) : null
  const propertyPerM2 = formatNumber(market.propertyPerM2)
  const symbol = currency === 'ARS' ? '$' : 'USD'
  const reading = text(r.comparables_reading)
  const source = text(r.comparables_source)

  return (
    <ReportPage
      attrs={attrs}
      title={text(data.title) ?? 'Con qué compite tu propiedad'}
      subtitle="Alquileres similares publicados hoy en la zona"
      appraisal={appraisal}
    >
      <ul className="flex flex-col gap-3">
        {comparables.map((c, i) => {
          const cCurrency = c.currency ?? 'USD'
          const price = formatMoney(c.price, cCurrency)
          const expenses = formatMoney(c.expenses, cCurrency)
          const perM2 = formatNumber(market.perM2[i])
          const area = formatArea(c.covered_area)
          const facts = [
            c.rooms ? `${c.rooms} amb` : null,
            area ? `${area} m² cubiertos` : null,
            c.bathrooms ? plural(c.bathrooms, 'baño', 'baños') : null,
            c.parking ? plural(c.parking, 'cochera', 'cocheras') : null,
          ].filter(Boolean)
          const portal = portalName(c.zonaprop_url)
          return (
            <li key={c.id} className="flex flex-col gap-3 rounded-3xl bg-[#f2f2f2] p-3 sm:flex-row sm:items-center sm:gap-4">
              {isHttpUrl(c.image_url) && (
                <img src={c.image_url} alt="" className="aspect-[16/10] w-full rounded-2xl object-cover sm:w-36 sm:shrink-0" />
              )}
              <div className="min-w-0 flex-1 px-2 sm:px-0">
                {text(c.address) && <p className="text-sm font-bold text-ink">{c.address}</p>}
                {facts.length > 0 && <p className="mt-1 text-xs text-gray-600">{facts.join(' · ')}</p>}
                {text(c.details) && <p className="mt-0.5 text-xs text-gray-600">{c.details}</p>}
                {isHttpUrl(c.zonaprop_url) && (
                  <a
                    href={c.zonaprop_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-xs font-semibold underline-offset-2 hover:underline"
                    style={{ color: BRAND }}
                  >
                    {portal ? `Ver aviso en ${portal}` : 'Ver aviso'}
                  </a>
                )}
              </div>
              {(price || expenses || perM2) && (
                <div className="shrink-0 px-2 pb-1 sm:px-3 sm:pb-0 sm:text-right">
                  {price && <p className="font-poppins text-xl font-bold leading-none" style={{ color: ACCENT }}>{price}</p>}
                  {expenses && <p className="mt-1.5 text-xs text-gray-600">Expensas {expenses}</p>}
                  {perM2 && <p className="mt-1 text-xs font-bold text-ink">{symbol} {perM2} por m²</p>}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {/* Con menos de 3 avisos se muestran los avisos, pero no el promedio. */}
      {avgPerM2 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <HeroCard className="!py-5">
            <p className="text-xs font-semibold">
              Promedio de los {COUNT_WORDS[market.countedCount] ?? market.countedCount} avisos
            </p>
            <p className="mt-1 font-poppins text-2xl font-bold leading-tight">{symbol} {avgPerM2} / m²</p>
          </HeroCard>
          {propertyPerM2 && recommended && (
            <HeroCard className="!py-5">
              <p className="text-xs font-semibold">Tu propiedad a {recommended}</p>
              <p className="mt-1 font-poppins text-2xl font-bold leading-tight">{symbol} {propertyPerM2} / m²</p>
            </HeroCard>
          )}
        </div>
      )}

      {reading && (
        <OutlineCard>
          <h3 className="font-poppins text-base font-bold" style={{ color: BRAND }}>Cómo lo leemos</h3>
          <p className="mt-1 text-sm text-ink">{reading}</p>
        </OutlineCard>
      )}

      <p className="px-2 text-[11px] text-gray-600">
        Valores por m² cubierto, sin expensas. Son precios de publicación, no de cierre.{source ? ` ${source}.` : ''}
      </p>
    </ReportPage>
  )
}
