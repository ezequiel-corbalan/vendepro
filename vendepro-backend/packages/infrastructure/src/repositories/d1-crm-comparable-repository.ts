import type { CrmComparableCandidate, CrmComparableOperation, CrmComparableRepository } from '@vendepro/core'

const LIMIT = 500
const ALQUILER = 2

const num = (v: unknown): number | null => {
  const n = Number(v)
  return v !== null && v !== undefined && Number.isFinite(n) && n > 0 ? n : null
}

function firstPhoto(json: unknown): string | null {
  try {
    const list = JSON.parse(String(json ?? '[]'))
    return Array.isArray(list) && typeof list[0] === 'string' ? list[0] : null
  } catch { return null }
}

export class D1CrmComparableRepository implements CrmComparableRepository {
  constructor(private readonly db: D1Database) {}

  async findCandidates(orgId: string, operation: CrmComparableOperation): Promise<CrmComparableCandidate[]> {
    // `vendida` es el cierre exitoso de las dos operaciones (migración 027):
    // sin separar por operación, un alquiler cerrado entraría como una venta.
    if (operation === 'alquiler') {
      const rows = (await this.db.prepare(`
        SELECT * FROM properties
        WHERE org_id = ? AND COALESCE(operation_type_id, 1) = ${ALQUILER}
          AND commercial_stage IN ('publicada', 'reservada', 'vendida')
        ORDER BY updated_at DESC LIMIT ${LIMIT}
      `).bind(orgId).all()).results as any[]
      return rows.map((r) => this.fromProperty(r, 'alquiler'))
    }

    const [sold, props] = await Promise.all([
      this.db.prepare(`
        SELECT * FROM sold_properties WHERE org_id = ?
        ORDER BY closed_at DESC NULLS LAST LIMIT ${LIMIT}
      `).bind(orgId).all(),
      this.db.prepare(`
        SELECT * FROM properties
        WHERE org_id = ? AND COALESCE(operation_type_id, 1) <> ${ALQUILER} AND commercial_stage = 'vendida'
        ORDER BY sold_date DESC NULLS LAST, updated_at DESC LIMIT ${LIMIT}
      `).bind(orgId).all(),
    ])
    return [
      ...(sold.results as any[]).map((r) => this.fromSold(r)),
      ...(props.results as any[]).map((r) => this.fromProperty(r, 'venta')),
    ]
  }

  async findProperty(orgId: string, propertyId: string) {
    const row = await this.db
      .prepare('SELECT * FROM properties WHERE id = ? AND org_id = ?')
      .bind(propertyId, orgId)
      .first() as any
    if (!row) return null
    const operation: CrmComparableOperation = Number(row.operation_type_id ?? 1) === ALQUILER ? 'alquiler' : 'venta'
    const sold = row.commercial_stage === 'vendida'
    const c = this.fromProperty(row, operation)
    // Una propiedad todavía en venta no tiene cierre aunque quede un dato viejo.
    return { ...c, ...(sold ? {} : { closing_price_usd: null, closed_at: null }), operation, sold }
  }

  private fromSold(r: any): CrmComparableCandidate {
    return {
      id: r.id, source: 'cierre',
      address: r.address_approx ?? null, neighborhood: r.neighborhood ?? null, property_type: r.property_type ?? null,
      covered_area: num(r.covered_area), total_area: num(r.total_area), semi_area: num(r.semi_area),
      rooms: num(r.rooms), bathrooms: num(r.bathrooms), parking: num(r.parking), age: null,
      currency: 'USD', price: num(r.listing_price_usd),
      closing_price_usd: num(r.closing_price_usd), closed_at: r.closed_at ?? null,
      image_url: firstPhoto(r.photos_json),
    }
  }

  private fromProperty(r: any, operation: CrmComparableOperation): CrmComparableCandidate {
    const currency = r.currency === 'ARS' ? 'ARS' as const : 'USD' as const
    const venta = operation === 'venta'
    return {
      id: r.id, source: 'propiedad',
      address: r.address ?? null, neighborhood: r.neighborhood ?? null, property_type: r.property_type ?? null,
      covered_area: num(r.covered_m2), total_area: num(r.size_m2), semi_area: null,
      rooms: num(r.rooms), bathrooms: num(r.bathrooms), parking: num(r.parking_spaces), age: num(r.antiquity_years),
      currency: venta ? 'USD' : currency,
      // Una venta publicada en pesos no se mezcla con valores en dólares.
      price: venta && currency !== 'USD' ? null : num(r.asking_price),
      // El cierre sale SÓLO de lo que se cargó como venta: ni el precio
      // publicado ni la última edición lo reemplazan.
      closing_price_usd: venta ? num(r.sold_price) : null,
      closed_at: venta ? r.sold_date ?? null : null,
      image_url: r.cover_photo ?? null,
    }
  }
}
