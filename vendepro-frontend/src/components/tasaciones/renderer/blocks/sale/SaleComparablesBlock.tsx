import type { AppraisalComparable, AppraisalContext } from '../../types'
import { formatArea, formatMoney, formatNumber, formatPct } from '@/lib/rental-appraisal-math'
import { portalName } from '@/lib/rental-appraisal-texts'
import { closingGapPct, comparablePerM2, gapText, headlinePrice, paginate, saleMarket } from '@/lib/sale-report'
import { ACCENT, BRAND, HeroCard, ReportPage, formatDate, plural, text, type BlockAttrs } from '../rental/rental-ui'
import { PhotoFrame } from './PhotoFrame'

interface Data { title?: string; subtitle?: string; variant?: 'published' | 'reserved' }
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

const ROWS_PER_PAGE = 5

/** Comparables en venta, o vendidas con su precio de cierre, según `variant`. */
export function SaleComparablesBlock({ data, appraisal, attrs }: Props) {
  const isSold = data.variant === 'reserved'
  const market = saleMarket(appraisal)
  const list = isSold ? market.sold : market.published
  if (list.length === 0) return null

  const title = text(data.title) ?? (isSold ? 'Lo que realmente se pagó' : 'Con qué compite tu propiedad')
  const subtitle = text(data.subtitle) ?? (isSold ? 'Propiedades similares vendidas en la zona' : 'Propiedades similares publicadas hoy en la zona')
  const medianValue = isSold ? market.soldMedian : market.publishedMedian
  const count = isSold ? market.soldPerM2.length : market.publishedPerM2.length
  const withPhotos = list.some((c) => text(c.image_url))
  const pages = paginate(list, ROWS_PER_PAGE)

  return (
    <>
      {pages.map((rows, i) => (
        <ReportPage
          key={i} attrs={i === 0 ? attrs : {}} appraisal={appraisal}
          title={title} subtitle={pages.length > 1 ? `${subtitle} (${i + 1} de ${pages.length})` : subtitle}
        >
          <ul className="flex flex-col gap-3">
            {rows.map((c) => <Row key={c.id} c={c} isSold={isSold} withPhoto={withPhotos} />)}
          </ul>
          {i === pages.length - 1 && (
            <>
              {medianValue !== null && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <HeroCard className="!py-5">
                    <p className="text-sm font-medium">{isSold ? `Mediana de ${count} cierres` : `Mediana de ${count} publicadas`}</p>
                    <p className="mt-1 font-poppins text-3xl font-bold leading-tight">USD {formatNumber(medianValue)} / m²</p>
                  </HeroCard>
                  {market.ownPerM2 && (
                    <HeroCard className="!py-5">
                      <p className="text-sm font-medium">Tu propiedad a {formatMoney(appraisal.prices?.suggested, 'USD')}</p>
                      <p className="mt-1 font-poppins text-3xl font-bold leading-tight">USD {formatNumber(market.ownPerM2)} / m²</p>
                    </HeroCard>
                  )}
                </div>
              )}
              <p className="px-2 text-sm text-gray-600 sm:px-4">
                {isSold
                  ? [gapText(market), 'Las direcciones pueden ser aproximadas.'].filter(Boolean).join(' ')
                  : 'Son precios de publicación: lo que se pide, no lo que se termina pagando.'}
              </p>
            </>
          )}
        </ReportPage>
      ))}
    </>
  )
}

function Row({ c, isSold, withPhoto }: { c: AppraisalComparable; isSold: boolean; withPhoto: boolean }) {
  const { amount, closed } = headlinePrice(c)
  const currency = c.currency ?? 'USD'
  const price = formatMoney(amount, closed ? 'USD' : currency)
  const perM2 = formatNumber(comparablePerM2(c))
  const gap = closingGapPct(c)
  const total = formatArea(c.total_area), covered = formatArea(c.covered_area)
  const facts = [
    c.rooms ? `${c.rooms} amb` : null,
    total && Number(c.total_area) > 0 ? `${total} m² totales` : null,
    covered && Number(c.covered_area) > 0 ? `${covered} m² cubiertos` : null,
    c.parking ? plural(c.parking, 'cochera', 'cocheras') : null,
  ].filter(Boolean)
  const closedAt = isSold ? formatDate(c.closed_at) : null
  const tags = [
    !isSold && c.days_on_market ? `${plural(c.days_on_market, 'día', 'días')} en venta` : null,
    !isSold && c.views_per_day ? `${formatArea(c.views_per_day)} vistas por día` : null,
    c.age ? `${plural(c.age, 'año', 'años')} de antigüedad` : null,
    closedAt ? `Vendida el ${closedAt}` : null,
  ].filter((t): t is string => !!t)
  const url = !isSold && /^https?:\/\//i.test(c.zonaprop_url ?? '') ? c.zonaprop_url! : null
  const portal = portalName(url)

  return (
    <li className="flex flex-col gap-3 rounded-[24px] bg-[#f4f4f4] p-3 sm:flex-row sm:items-center sm:gap-5">
      {withPhoto && <PhotoFrame src={c.image_url} className="aspect-[16/10] w-full rounded-2xl sm:w-44 sm:shrink-0" />}
      <div className={`min-w-0 flex-1 px-2 ${withPhoto ? 'sm:px-0' : 'sm:px-3'}`}>
        {text(c.address) && <p className="text-sm font-semibold text-ink sm:text-[0.95rem]">{c.address}</p>}
        {facts.length > 0 && <p className="mt-1 text-sm text-gray-600">{facts.join(' · ')}</p>}
        {tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((t) => <li key={t} className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-ink">{t}</li>)}
          </ul>
        )}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-block text-xs font-semibold underline-offset-2 hover:underline" style={{ color: BRAND }}>
            {portal ? `Ver aviso en ${portal}` : 'Ver aviso'}
          </a>
        )}
      </div>
      {price && (
        <div className="shrink-0 px-2 pb-1 sm:px-3 sm:pb-0 sm:text-right">
          {isSold && <p className="text-xs font-medium text-gray-600">{closed ? 'Se vendió a' : 'Publicada a'}</p>}
          <p className="mt-0.5 font-poppins text-2xl font-bold leading-none" style={{ color: ACCENT }}>{price}</p>
          {perM2 && (closed || !isSold) && <p className="mt-1.5 text-sm font-semibold text-ink">USD {perM2} por m²</p>}
          {closed && c.price ? (
            <p className="mt-1 text-xs text-gray-600">
              {`Publicada a ${formatMoney(c.price, currency)}`}
              {gap !== null && Math.abs(gap) >= 0.1 && <span className="font-semibold text-ink">{` (${gap > 0 ? '−' : '+'}${formatPct(gap)})`}</span>}
            </p>
          ) : null}
          {isSold && !closed && <p className="mt-1 text-xs text-gray-600">Cierre no informado</p>}
        </div>
      )}
    </li>
  )
}
