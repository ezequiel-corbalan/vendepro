import type { AppraisalContext } from '../renderer/types'

export const MOCK_APPRAISAL: AppraisalContext = {
  id: 'mock',
  property_address: 'Av. Siempreviva 742',
  neighborhood: 'Villa Urquiza',
  city: 'CABA',
  property_type: 'casa',
  covered_area: 185,
  total_area: 240,
  semi_area: 20,
  weighted_area: 200,
  swot: {
    strengths: 'Ubicación cercana al subte. Casa bien iluminada.',
    weaknesses: 'Necesita pintura en ambientes principales.',
    opportunities: 'Zona con plusvalía ascendente.',
    threats: 'Nuevos desarrollos cercanos.',
  },
  prices: { suggested: 450000, test: 475000, expected_close: 420000, usd_per_m2: 2432 },
  comparables: [
    { id: 'c1', appraisal_id: 'mock', kind: 'publicacion', zonaprop_url: null, address: 'Av. Cabildo 3000', total_area: 200, covered_area: 180, price: 440000, usd_per_m2: 2444, days_on_market: null, views_per_day: null, age: null, closing_price_usd: null, closed_at: null, source_sold_property_id: null, sort_order: 0 },
    { id: 'c2', appraisal_id: 'mock', kind: 'venta', zonaprop_url: null, address: 'Mendoza 4200', total_area: 220, covered_area: 195, price: 460000, usd_per_m2: 2359, days_on_market: null, views_per_day: null, age: null, closing_price_usd: 425000, closed_at: '2026-02-15', source_sold_property_id: null, sort_order: 1 },
  ],
  agent: { name: 'Ana Pérez', phone: '+54 11 5555-5555', email: 'ana@inmobiliaria.test', avatar_url: null },
  org: { name: 'Inmobiliaria de ejemplo', logo_url: null, brand_color: '#ff007c', brand_accent_color: '#ff8017' },
}

const mockComparable = (i: number, address: string, covered: number, price: number, expenses: number, details: string) => ({
  id: `rc${i}`, appraisal_id: 'mock-alquiler', kind: 'publicacion' as const, zonaprop_url: null, address,
  total_area: null, covered_area: covered, price, usd_per_m2: null, days_on_market: null, views_per_day: null, age: null,
  closing_price_usd: null, closed_at: null, source_sold_property_id: null, sort_order: i,
  currency: 'ARS' as const, expenses, rooms: 2, bathrooms: 1, details,
})

/** Mock de una tasación de ALQUILER, para previsualizar plantillas de alquiler. */
export const MOCK_RENTAL_APPRAISAL: AppraisalContext = {
  ...MOCK_APPRAISAL,
  id: 'mock-alquiler',
  property_address: 'Calle Ejemplo 1234',
  property_type: 'departamento',
  covered_area: 43.5,
  total_area: 49.5,
  semi_area: 6,
  weighted_area: 45.48,
  operation_type: 'alquiler',
  currency: 'ARS',
  contact_name: 'Propietarios de Calle Ejemplo 1234',
  created_at: '2026-12-15T12:00:00Z',
  swot: { strengths: 'Categoría del edificio\nZona\nDos baños', weaknesses: 'Compite con departamentos de 3 ambientes', opportunities: null, threats: null },
  prices: { suggested: 950000, test: 1050000, expected_close: null, usd_per_m2: null },
  rental: {
    unit: '707', rooms: 2, bathrooms: 2, trial_days: 10, review_day: 30,
    adjustment_index: 'IPC', adjustment_frequency: 'Trimestral', term_months: 24,
    surface_weights: { covered: 1, semi: 0.33, uncovered: 0.25 },
    pre_publication_tasks: ['Limpieza general y ambientes despejados para las fotos'],
    why_points: [
      { title: 'Los comparables', body: 'Hay 3 departamentos similares publicados en la zona.' },
      { title: 'Tu propiedad', body: 'Suma por el edificio, la zona y los dos baños.' },
    ],
  },
  comparables: [
    mockComparable(0, 'Calle Uno al 1900', 40, 999000, 280000, 'Pileta, gimnasio y SUM'),
    mockComparable(1, 'Calle Uno 2065', 44, 1050000, 215000, 'Semipiso con balcón'),
    mockComparable(2, 'Calle Uno 1960', 48, 1100000, 350000, 'Piso alto con balcón'),
  ],
}
