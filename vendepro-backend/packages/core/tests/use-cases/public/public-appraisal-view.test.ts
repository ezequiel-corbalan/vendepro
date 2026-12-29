import { describe, it, expect } from 'vitest'
import { toPublicAppraisal, GetPublicAppraisalUseCase } from '../../../src/application/use-cases/public/get-public-appraisal'
import { Appraisal } from '../../../src/domain/entities/appraisal'

function make(over: Record<string, unknown> = {}) {
  return Appraisal.create({
    id: 'a1', org_id: 'o1', agent_id: 'u1',
    property_address: 'Calle Ejemplo 1234', neighborhood: 'Villa Urquiza', city: 'Buenos Aires',
    property_type: 'departamento',
    covered_area: 43.5, total_area: 49.5, semi_area: 6, weighted_area: 45.48,
    strengths: null, weaknesses: null, opportunities: null, threats: null, publication_analysis: null,
    suggested_price: 950000, test_price: 1050000, expected_close_price: null, usd_per_m2: null,
    lead_id: null, status: 'draft', public_slug: 'calle-ejemplo-1234',
    comparables: [],
    ...over,
  } as any).toObject()
}

describe('toPublicAppraisal', () => {
  it('publica el nombre del contacto y NUNCA teléfono ni email del propietario', () => {
    const props = { ...make({ contact_name: 'Propietarios de Ejemplo 1234' }), contact_phone: '11-0000-0000', contact_email: 'dueno@example.com' } as any
    const pub = toPublicAppraisal(props) as any
    expect(pub.contact_name).toBe('Propietarios de Ejemplo 1234')
    expect(pub).not.toHaveProperty('contact_phone')
    expect(pub).not.toHaveProperty('contact_email')
    expect(JSON.stringify(pub)).not.toContain('dueno@example.com')
    expect(JSON.stringify(pub)).not.toContain('11-0000-0000')
  })

  it('descarta cualquier campo que no esté en la lista cerrada', () => {
    const pub = toPublicAppraisal({ ...make(), nota_interna: 'no publicar', lead_id: 'lead-9' } as any) as any
    expect(pub).not.toHaveProperty('nota_interna')
    expect(pub).not.toHaveProperty('lead_id')
  })

  it('no publica el mínimo para negociar salvo que el asesor lo active', () => {
    const oculto = toPublicAppraisal(make({ operation_type: 'alquiler', rental: { min_price: 900000, expenses: 200000 } }))
    expect(oculto.rental).toEqual({ expenses: 200000 })
    expect(JSON.stringify(oculto)).not.toContain('900000')

    const visible = toPublicAppraisal(make({ operation_type: 'alquiler', rental: { min_price: 900000, show_min_price: true } }))
    expect(visible.rental?.min_price).toBe(900000)
  })

  it('en alquiler no sale precio de cierre', () => {
    const props = { ...make({ operation_type: 'alquiler' }), expected_close_price: 123 } as any
    expect(toPublicAppraisal(props).expected_close_price).toBeNull()
  })

  it('una tasación de venta conserva sus campos de siempre', () => {
    const pub = toPublicAppraisal(make({ suggested_price: 120000, expected_close_price: 110000, usd_per_m2: 2500 }))
    expect(pub.operation_type).toBe('venta')
    expect(pub.currency).toBe('USD')
    expect(pub.suggested_price).toBe(120000)
    expect(pub.expected_close_price).toBe(110000)
    expect(pub.usd_per_m2).toBe(2500)
    expect(pub.rental).toBeNull()
  })
})

describe('GetPublicAppraisalUseCase', () => {
  it('devuelve la proyección pública y los datos del asesor', async () => {
    const entity = Appraisal.create({ ...make({ contact_name: 'Familia Ejemplo' }) } as any)
    const repo = {
      findPublicByIdOrSlugWithOrg: async () => ({
        appraisal: entity,
        org: { name: 'Inmobiliaria', logo_url: null, brand_color: null },
        agent: { name: 'Ana', phone: '11-1111-1111', email: 'ana@inmo.test', photo_url: null },
      }),
    }
    const blocks = { findEnabledByOrg: async () => [] }
    const res = await new GetPublicAppraisalUseCase(repo as any, blocks as any).execute('calle-ejemplo-1234')
    expect(res?.agent).toEqual({ name: 'Ana', phone: '11-1111-1111', email: 'ana@inmo.test', photo_url: null })
    expect(res?.appraisal.contact_name).toBe('Familia Ejemplo')
    expect(res?.appraisal).not.toHaveProperty('lead_id')
  })
})
