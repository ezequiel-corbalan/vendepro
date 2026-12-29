import type { AppraisalContext } from '../../types'
import { formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import { comparablePerM2, headlinePrice, positionText, saleMarket, salePerM2 } from '@/lib/sale-report'
import { BRAND, SoftCard, formatDate, splitLines, text, type BlockAttrs } from '../rental/rental-ui'
import { MarketPosition } from './MarketPosition'
import { PhotoFrame } from './PhotoFrame'

interface Data { title?: string; cover_image_url?: string | null; legal_text?: string }
interface Props { data: Data; appraisal: AppraisalContext; attrs: BlockAttrs }

const MAX_COMPARABLES = 5
const MAX_TRAITS = 4
/** Con textos largos van menos renglones, pero enteros, para no pasar de la hoja. */
const LONG_TRAIT = 36
const LONG_ADDRESS = 34

/** La tasación entera en una hoja: para imprimir y dejar en la visita. */
export function SaleSheetBlock({ data, appraisal, attrs }: Props) {
  const p = appraisal.prices
  const suggested = formatMoney(p?.suggested, 'USD')
  if (!suggested) return null
  const m = saleMarket(appraisal)
  const perM2 = (v: number | null | undefined) => {
    const n = formatNumber(salePerM2(v, m.area))
    return n ? `USD ${n} / m²` : null
  }
  const side = [
    { label: 'Valor de prueba', value: formatMoney(p?.test, 'USD'), perM2: perM2(p?.test) },
    { label: 'Cierre esperado', value: formatMoney(p?.expected_close, 'USD'), perM2: perM2(p?.expected_close) },
  ].filter((s) => s.value)
  const covered = formatArea(appraisal.covered_area), total = formatArea(appraisal.total_area)
  const facts = [text(appraisal.neighborhood), covered ? `${covered} m² cubiertos` : null, total ? `${total} m² totales` : null].filter(Boolean).join(' · ')
  const traits = [
    { title: 'A favor', lines: splitLines(appraisal.swot?.strengths) },
    { title: 'A tener en cuenta', lines: splitLines(appraisal.swot?.weaknesses) },
  ].filter((t) => t.lines.length > 0)
  const wordy = traits.some((x) => x.lines.slice(0, MAX_TRAITS).some((l) => l.length > LONG_TRAIT))
  // Primero los cierres reales: son los que mejor explican el valor.
  const ordered = [...m.sold.filter((c) => headlinePrice(c).closed), ...m.published, ...m.sold.filter((c) => !headlinePrice(c).closed)]
  const rows = ordered.filter((c) => headlinePrice(c).amount).slice(0, wordy ? MAX_COMPARABLES - 1 : MAX_COMPARABLES)
  const agent = appraisal.agent
  const date = formatDate(appraisal.created_at)
  const logo = text(appraisal.org?.logo_url), legal = text(data.legal_text)

  return (
    <section {...attrs} data-rental-page="true" className="bg-white px-4 py-6 sm:px-10 sm:py-8 print:px-10 print:pb-0 print:pt-6">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 print:max-w-none print:gap-3">
        <div className="grid grid-cols-1 overflow-hidden rounded-[28px] sm:grid-cols-[1.25fr_1fr]" style={{ backgroundColor: BRAND }}>
          <div className="flex flex-col justify-center px-6 py-5 text-white sm:px-8">
            <p className="text-sm font-medium">{[text(data.title) ?? 'Tasación', date].filter(Boolean).join(' · ')}</p>
            <h1 className={`mt-2 text-balance font-poppins font-bold leading-tight ${appraisal.property_address.length > LONG_ADDRESS ? 'text-2xl' : 'text-3xl'}`}>{appraisal.property_address}</h1>
            {facts && <p className="mt-3 text-sm">{facts}</p>}
          </div>
          {/* Absoluta: la foto se adapta al alto del título, no al revés. */}
          {text(data.cover_image_url) && (
            <div className="relative min-h-52 sm:min-h-48 print:min-h-40">
              <PhotoFrame src={data.cover_image_url} className="absolute inset-0 h-full w-full" />
            </div>
          )}
        </div>

        <div className={`grid grid-cols-1 gap-3 ${side.length ? 'sm:grid-cols-[1.5fr_1fr]' : ''}`}>
          <SoftCard className="flex flex-col justify-center">
            <p className="text-sm font-semibold text-ink">Valor de publicación sugerido</p>
            <p className="mt-2 whitespace-nowrap font-poppins text-[min(9vw,2.5rem)] font-bold leading-none sm:text-5xl" style={{ color: BRAND }}>{suggested}</p>
            {perM2(p?.suggested) && <p className="mt-3 text-sm font-medium text-gray-600">{perM2(p?.suggested)}</p>}
          </SoftCard>
          {side.length > 0 && (
            <div className="grid gap-3">
              {side.map((s) => (
                <SoftCard key={s.label} className="!py-3">
                  <p className="text-xs font-semibold text-gray-600">{s.label}</p>
                  <p className="mt-1 font-poppins text-xl font-bold leading-tight text-ink">{s.value}</p>
                  {s.perM2 && <p className="text-xs text-gray-600">{s.perM2}</p>}
                </SoftCard>
              ))}
            </div>
          )}
        </div>

        {m.ownPerM2 && m.publishedPerM2.length + m.soldPerM2.length >= 3 && (
          <SoftCard className="!py-3">
            <MarketPosition market={m} compact />
            {positionText(m) && <p className="mt-3 text-sm font-medium text-ink">{positionText(m)}</p>}
          </SoftCard>
        )}

        {traits.length > 0 && (
          <div className={`grid grid-cols-1 gap-3 ${traits.length > 1 ? 'sm:grid-cols-2' : ''}`}>
            {traits.map((t) => (
              <SoftCard key={t.title} className="!py-3">
                <h2 className="font-poppins text-base font-semibold" style={{ color: BRAND }}>{t.title}</h2>
                <ul className="mt-1">{t.lines.slice(0, wordy ? MAX_TRAITS / 2 : MAX_TRAITS).map((l) => <li key={l} className="line-clamp-2 text-sm text-ink">{l}</li>)}</ul>
              </SoftCard>
            ))}
          </div>
        )}

        {rows.length > 0 && (
          <table className="w-full text-left text-sm">
            <caption className="pb-1 text-left font-poppins text-base font-semibold" style={{ color: BRAND }}>Con qué la comparamos</caption>
            <thead>
              <tr className="border-b border-gray-300 text-xs text-gray-600">
                <th className="py-1.5 font-medium">Propiedad</th><th className="px-2 font-medium">Estado</th>
                <th className="px-2 text-right font-medium">Precio</th><th className="hidden text-right font-medium sm:table-cell">Por m²</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const { amount, closed } = headlinePrice(c)
                const n = formatNumber(comparablePerM2(c))
                const area = Number(c.total_area) > 0 ? formatArea(c.total_area) : Number(c.covered_area) > 0 ? formatArea(c.covered_area) : null
                return (
                  <tr key={c.id} className="border-b border-gray-200">
                    <td className="w-full max-w-0 truncate py-1.5 font-medium text-ink">{[text(c.address) ?? 'Propiedad similar', area ? `${area} m²` : null].filter(Boolean).join(' · ')}</td>
                    <td className="px-2 text-gray-600">{closed ? 'Vendida' : 'Publicada'}</td>
                    <td className="whitespace-nowrap px-2 text-right font-semibold text-ink">{formatMoney(amount, closed ? 'USD' : c.currency ?? 'USD')}</td>
                    <td className="hidden whitespace-nowrap text-right text-gray-600 sm:table-cell">{n ? `USD ${n}` : ''}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {(text(agent?.name) || logo || legal) && (
          <footer className="-mx-4 -mb-6 mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 bg-[#ebebeb] px-6 py-4 sm:-mx-10 sm:-mb-8 sm:flex-nowrap sm:px-10 print:mb-0">
            {text(agent?.avatar_url) && <img src={agent!.avatar_url!} alt="" className="h-16 w-16 shrink-0 rounded-full object-cover" />}
            {text(agent?.name) && (
              <div className="shrink-0">
                <p className="text-sm font-semibold text-ink">{agent!.name}</p>
                {text(agent!.phone) && <p className="text-sm font-semibold" style={{ color: BRAND }}>{agent!.phone}</p>}
                {text(agent!.email) && <p className="text-xs text-gray-600">{agent!.email}</p>}
              </div>
            )}
            {legal && <p className="order-last min-w-0 basis-full text-[10px] sm:order-none sm:flex-1 sm:basis-0 leading-snug text-gray-600">{legal}</p>}
            {logo && <img src={logo} alt={appraisal.org?.name ?? ''} className="ml-auto h-16 w-auto shrink-0 object-contain" />}
          </footer>
        )}
      </div>
    </section>
  )
}
