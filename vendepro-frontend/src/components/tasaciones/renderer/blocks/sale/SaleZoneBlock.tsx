import type { AppraisalContext } from '../../types'
import { formatArea, formatMoney, formatNumber } from '@/lib/rental-appraisal-math'
import { BRAND, ReportPage, text, type BlockAttrs } from '../rental/rental-ui'

export interface SaleZoneData {
  title?: string
  neighborhood_name?: string
  map_image_url?: string | null
  min_m2_price?: number; median_m2_price?: number; avg_m2_price?: number
  min_price?: number; median_price?: number; avg_price?: number
  published_count?: number
  avg_area?: number
  source_label?: string
}
interface Props { data: SaleZoneData; appraisal: AppraisalContext; attrs: BlockAttrs }

const columns = (d: SaleZoneData) => [
  { label: 'Mínimo', perM2: d.min_m2_price, price: d.min_price, hero: false },
  { label: 'Mediana', perM2: d.median_m2_price, price: d.median_price, hero: true },
  { label: 'Promedio', perM2: d.avg_m2_price, price: d.avg_price, hero: false },
].filter((c) => Number(c.perM2) > 0 || Number(c.price) > 0)
export const hasSaleZone = (d: SaleZoneData) => !!text(d.map_image_url) || columns(d).length > 0

/**
 * Valores de publicación del barrio: mapa, mínimo, mediana y promedio. No se
 * comparan con el m² de la propiedad: el portal divide por metros totales y la
 * tasación por metros ponderados.
 */
export function SaleZoneBlock({ data, appraisal, attrs }: Props) {
  const cols = columns(data)
  const map = text(data.map_image_url)
  if (!map && cols.length === 0) return null
  const zone = text(data.neighborhood_name) ?? text(appraisal.neighborhood)
  const context = [
    data.published_count ? `${formatNumber(data.published_count)} propiedades publicadas` : null,
    data.avg_area ? `${formatArea(data.avg_area)} m² en promedio` : null,
  ].filter(Boolean).join(' · ')

  return (
    <ReportPage attrs={attrs} title={text(data.title) ?? 'Qué está pasando en tu zona'} subtitle={zone} appraisal={appraisal}>
      {map && (
        <figure>
          <img src={map} alt="Mapa de propiedades publicadas en la zona" className="aspect-[16/9] w-full rounded-[24px] object-cover" />
          {context && <figcaption className="mt-2 text-center text-sm text-gray-600">{context}</figcaption>}
        </figure>
      )}
      {cols.length > 0 && (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as string]: cols.length }}>
          {cols.map((c) => {
            const perM2 = formatNumber(Number(c.perM2) > 0 ? c.perM2 : null)
            const price = formatMoney(c.price, 'USD')
            return (
              <div key={c.label} className={`rounded-[24px] px-5 py-6 text-center ${c.hero ? 'text-white' : 'bg-[#f4f4f4] text-ink'}`}
                style={c.hero ? { backgroundColor: BRAND } : undefined}>
                <dt className="text-sm font-semibold">{c.label}</dt>
                <dd className="mt-3 font-poppins text-2xl font-bold leading-none">{perM2 ? `USD ${perM2} / m²` : price}</dd>
                {perM2 && price && <dd className="mt-3 text-sm font-medium">{price}</dd>}
              </div>
            )
          })}
        </dl>
      )}
      {!map && context && <p className="px-2 text-sm text-gray-600 sm:px-4">{context}</p>}
      <p className="px-2 text-xs text-gray-600 sm:px-4">
        {`Valores de publicación, no de cierre.${text(data.source_label) ? ` Fuente: ${data.source_label}.` : ''}`}
      </p>
    </ReportPage>
  )
}
