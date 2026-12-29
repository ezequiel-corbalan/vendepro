import { describe, it, expect } from 'vitest'
import type { AppraisalComparable, AppraisalContext } from '@/components/tasaciones/renderer/types'
import { MOCK_APPRAISAL } from '@/components/tasaciones/admin/MOCK_APPRAISAL'
import { blockLayout, closingGapPct, gapText, headlinePrice, paginate, positionText, saleMarket, saleWhyPoints } from '../sale-report'
import { parsePoints } from '@/components/tasaciones/editor/block-forms/SaleReportForms'

const comp = (p: Partial<AppraisalComparable>): AppraisalComparable => ({ ...MOCK_APPRAISAL.comparables![0], usd_per_m2: null, ...p })
const ctx = (comparables: AppraisalComparable[], p: Partial<AppraisalContext> = {}): AppraisalContext => ({ ...MOCK_APPRAISAL, weighted_area: 100, prices: { suggested: 200000 } as any, comparables, ...p })
const pub = (m: number, price = m * 100) => comp({ kind: 'publicacion', usd_per_m2: m, price })
const sold = (m: number, price: number, close: number | null) => comp({ kind: 'venta', usd_per_m2: m, price, closing_price_usd: close })

describe('cuentas del informe de venta', () => {
  it('nunca supone el cierre: sin dato informado, es una publicada', () => {
    expect(headlinePrice(sold(2000, 200000, null))).toEqual({ amount: 200000, closed: false })
    expect(closingGapPct(sold(2000, 200000, null))).toBeNull()
    expect(closingGapPct(sold(2000, 200000, 190000))).toBeCloseTo(5)
  })
  it('las ventas sin cierre no entran en la mediana de vendidas', () => {
    const m = saleMarket(ctx([sold(1900, 200000, 190000), sold(2100, 220000, 210000), sold(9000, 900000, null)]))
    expect(m.soldPerM2).toEqual([1900, 2100])
    expect(m.soldMedian).toBe(2000)
  })
  it('con un solo caso no hay mediana ni promedio', () => {
    const m = saleMarket(ctx([pub(2000), sold(1900, 200000, 190000)]))
    expect([m.publishedMedian, m.soldMedian, m.avgGapPct]).toEqual([null, null, null])
    expect(positionText(m)).toBeNull()
    expect(saleWhyPoints(ctx([pub(2000)]), m)).toEqual([])
  })
  it('explica la posición sin repetir la frase', () => {
    const line = saleMarket(ctx([pub(2000), pub(2010), sold(1990, 200000, 199000), sold(2000, 210000, 200000)]))
    expect(positionText(line)).toBe('Con el valor sugerido, el m² de tu propiedad queda en línea con lo que se publica y lo que se vendió.')
    const off = saleMarket(ctx([pub(2500), pub(2500), sold(1600, 170000, 160000), sold(1600, 170000, 160000)]))
    expect(positionText(off)).toContain('20,0% por debajo de lo que se publica y 25,0% por encima de lo que se vendió')
    expect(gapText(off)).toContain('por debajo del precio publicado')
  })
  it('los avisos en pesos no se mezclan en USD/m²', () => {
    expect(saleMarket(ctx([comp({ kind: 'publicacion', currency: 'ARS', price: 9e7, usd_per_m2: 2000 })])).publishedPerM2).toEqual([])
  })
  it('pagina sin dejar una hoja con un solo comparable', () => {
    expect(paginate([1, 2, 3, 4, 5, 6], 5).map((p) => p.length)).toEqual([4, 2])
    expect(paginate([1, 2, 3, 4, 5], 5)).toHaveLength(1)
  })
  it('sólo reconoce los diseños conocidos', () => {
    expect([blockLayout({ layout: 'report' }), blockLayout({ layout: 'otro' }), blockLayout({}), blockLayout(null)]).toEqual(['report', null, null, null])
  })
  it('lee los datos del gráfico e ignora renglones a medias', () => {
    expect(parsePoints('2024; 1.693\nS1 2025; 1982,5\n2026;\n')).toEqual([{ label: '2024', value: 1693 }, { label: 'S1 2025', value: 1982.5 }])
  })
})
