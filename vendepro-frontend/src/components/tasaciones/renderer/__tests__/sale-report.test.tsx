import { describe, it, expect } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { TemplateRenderer } from '../TemplateRenderer'
import { getBlockCompleteness } from '../block-completeness'
import type { AppraisalContext, TemplateBlock } from '../types'
import { MOCK_APPRAISAL } from '../../admin/MOCK_APPRAISAL'

// Las plantillas de sistema reales, leídas de la migración que las siembra.
const sql = readFileSync(resolve(process.cwd(), '../vendepro-backend/migrations_v2/068_appraisal_templates_venta.sql'), 'utf8').split('\r\n').join('\n')
const [COMPLETA, DIRECTA] = sql.split("'[\n").slice(1).map((part) => JSON.parse(('[\n' + part.slice(0, part.indexOf("\n  ]'") + 4)).split("''").join("'"))) as TemplateBlock[][]
// "Una hoja" no se ofrece como plantilla de sistema; el diseño sigue disponible en la portada.
const HOJA = [{ id: 'b-sheet', type: 'cover', binding_mode: 'tasacion', include_in_pdf: true, sort_order: 0, data: { layout: 'sheet', title: 'Tasación' } }] as unknown as TemplateBlock[]

const base = MOCK_APPRAISAL.comparables![0]
const pub = (i: number) => ({ ...base, id: `p${i}`, address: `Publicada ${i}`, image_url: i % 2 ? 'https://fotos.test/a.jpg' : null })
const sold = (i: number, close: number | null = 425000) => ({ ...base, id: `s${i}`, kind: 'venta' as const, address: `Vendida ${i}`, price: 460000, closing_price_usd: close, closed_at: '2026-02-15' })
const FULL: AppraisalContext = { ...MOCK_APPRAISAL, contact_name: 'Ana', created_at: '2026-12-17', comparables: [pub(1), pub(2), pub(3), sold(1), sold(2)] }
const EMPTY: AppraisalContext = { ...MOCK_APPRAISAL, comparables: [], swot: {} as any, prices: {} as any, agent: null, org: null as any, covered_area: null, total_area: null, semi_area: null, weighted_area: null }

const show = (blocks: TemplateBlock[], a: AppraisalContext) => {
  const { container } = render(<TemplateRenderer snapshot={blocks} appraisal={a} />)
  return { container, text: container.textContent ?? '', pages: container.querySelectorAll('[data-rental-page]').length }
}
const withData = (blocks: TemplateBlock[], id: string, data: object) => blocks.map((b) => (b.id === id ? { ...b, data: { ...b.data, ...data } } : b)) as TemplateBlock[]
function expectNoHoles(text: string) {
  for (const bad of ['null', 'undefined', 'NaN', '—', '{{']) expect(text).not.toContain(bad)
  expect(text).not.toMatch(/\[[^\]]*\]/)
  expect(text).not.toMatch(/(USD|\$)\s?0(?![.,\d])/)
}

describe('plantillas de venta para imprimir', () => {
  it('son genéricas: sin cifras ni datos de ninguna inmobiliaria', () => {
    expect(sql).not.toMatch(/marcela|genta|3906|deinmobiliarios|107\.?500|honorarios_pct|exclusividad_dias/i)
    expect([COMPLETA.length, DIRECTA.length]).toEqual([12, 6])
    expect(sql.split('INSERT OR IGNORE')).toHaveLength(3)
  })
  it.each([['completa', COMPLETA], ['directa', DIRECTA], ['una hoja', HOJA]])('%s: completa o vacía, nunca muestra huecos', (_n, blocks) => {
    for (const a of [FULL, EMPTY]) expectNoHoles(show(blocks, a).text)
  })
  it('completa deja el precio casi al final; directa lo pone primero', () => {
    const order = (b: TemplateBlock[]) => b.findIndex((x) => x.type === 'price_projection')
    expect([order(COMPLETA), order(DIRECTA)]).toEqual([10, 1])
  })
  it('sin datos de mercado, zona ni honorarios, esas páginas no salen', () => {
    const { text } = show(COMPLETA, FULL)
    for (const t of ['Cómo está el mercado', 'Cómo sabemos si', 'La historia del mercado', 'Qué está pasando', 'Honorarios', '%Trabajamos']) expect(text).not.toContain(t)
    expect(getBlockCompleteness(COMPLETA.find((b) => b.id === 'b-market')!, FULL).complete).toBe(false)
  })
  it('una hoja es una sola página', () => {
    const { pages, text } = show(HOJA, FULL)
    expect(pages).toBe(1)
    expect(text).toContain('USD 450.000')
    expect(text).toContain('Ana Pérez')
  })
})

describe('páginas', () => {
  it('separa publicadas y vendidas, con publicado y cierre', () => {
    const { text } = show(DIRECTA, { ...FULL, comparables: [pub(1), sold(1), sold(2, null)] })
    expect(text.split('Publicada 1')).toHaveLength(2)
    expect(text).toContain('Se vendió aUSD 425.000')
    expect(text).toContain('Publicada a USD 460.000 (−7,6%)')
    expect(text).toContain('Cierre no informado')
  })
  it('una foto que no carga se reemplaza por un recuadro', () => {
    const { container } = show(DIRECTA, FULL)
    const img = container.querySelector('img[src*="fotos.test"]')!
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer')
    const before = container.querySelectorAll('img[src*="fotos.test"]').length
    fireEvent.error(img)
    expect(container.querySelectorAll('img[src*="fotos.test"]')).toHaveLength(before - 1)
  })
  it('el mercado lo calcula el código', () => {
    const { text } = show(withData(COMPLETA, 'b-market', { published_count: 107500, sold_count: 6612 }), FULL)
    expect(text).toContain('De cada 16 avisos, se vende uno')
    expect(text).toContain('Es el 6,2% de lo publicado.')
  })
  it('los honorarios salen sólo si están cargados', () => {
    expect(show(withData(DIRECTA, 'b-conditions', { honorarios_pct: 3, exclusividad_dias: 120 }), FULL).text).toContain('3%Honorarios')
  })
})
