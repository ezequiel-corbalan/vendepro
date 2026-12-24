import type { PropertyLinkRepository } from '@vendepro/core'

export class D1PropertyLinkRepository implements PropertyLinkRepository {
  constructor(private readonly db: D1Database) {}

  async findPropertyId(orgId: string, provider: string, externalId: string): Promise<string | null> {
    const row = await this.db
      .prepare('SELECT property_id FROM property_links WHERE org_id = ? AND provider = ? AND external_id = ?')
      .bind(orgId, provider, externalId)
      .first<{ property_id: string }>()
    return row?.property_id ?? null
  }

  async findPropertyIds(orgId: string, provider: string, externalIds: string[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {}
    // D1 admite hasta 100 parámetros por consulta: de a 90 ids.
    for (let i = 0; i < externalIds.length; i += 90) {
      const chunk = externalIds.slice(i, i + 90)
      const rows = (await this.db
        .prepare(`SELECT external_id, property_id FROM property_links WHERE org_id = ? AND provider = ? AND external_id IN (${chunk.map(() => '?').join(',')})`)
        .bind(orgId, provider, ...chunk)
        .all<{ external_id: string; property_id: string }>()).results
      for (const r of rows) out[r.external_id] = r.property_id
    }
    return out
  }

  async save(orgId: string, provider: string, externalId: string, propertyId: string, externalCode?: string | null): Promise<void> {
    await this.db
      .prepare('INSERT OR IGNORE INTO property_links (org_id, provider, external_id, property_id, external_code) VALUES (?,?,?,?,?)')
      .bind(orgId, provider, externalId, propertyId, externalCode ?? null)
      .run()
  }
}
