/**
 * Planilla de responsables de propiedades (KiteProp).
 *
 * La inmobiliaria lleva una hoja con dos columnas que importan: el ID del aviso
 * en KiteProp y el nombre de pila de quien se encarga. Acá se lee ese texto
 * (pegado desde la hoja o un CSV) y se reconoce a cada responsable entre los
 * usuarios de la org. Todo puro: sin base ni red.
 */

export interface ResponsableRow {
  /** ID del aviso en KiteProp, tal cual está en la hoja. */
  external_id: string
  /** Nombre como lo escribieron ("Andrés", "andres ", "Rocio"). */
  responsable: string
  address: string | null
}

export interface ParsedResponsablesSheet {
  rows: ResponsableRow[]
  /** Filas con ID pero sin responsable escrito. */
  withoutResponsable: number
  /** Motivo por el que no se pudo leer nada (encabezados faltantes, texto vacío). */
  error: string | null
}

const ID_HEADERS = ['property_id', 'propertyid', 'id', 'id propiedad', 'id kiteprop', 'codigo', 'property id']
const RESPONSABLE_HEADERS = ['responsable', 'agente', 'encargado', 'encargada', 'asesor', 'asesora']
const ADDRESS_HEADERS = ['direccion', 'address', 'propiedad', 'domicilio']

/** Minúsculas, sin acentos, sin espacios de más. */
export function normalizeResponsableName(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
}

function detectDelimiter(headerLine: string): string {
  if (headerLine.includes('\t')) return '\t'
  const semis = (headerLine.match(/;/g) ?? []).length
  const commas = (headerLine.match(/,/g) ?? []).length
  return semis > commas ? ';' : ','
}

/** Parte una línea respetando comillas dobles ("Laprida 994, Recoleta"). */
function splitLine(line: string, delimiter: string): string[] {
  const out: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') quoted = false
      else cur += ch
    } else if (ch === '"') {
      quoted = true
    } else if (ch === delimiter) {
      out.push(cur); cur = ''
    } else {
      cur += ch
    }
  }
  out.push(cur)
  return out.map((c) => c.trim())
}

/**
 * Lee la planilla. Si un ID aparece dos veces gana la última fila que tenga
 * responsable (la hoja se va completando hacia abajo).
 */
export function parseResponsablesSheet(text: string): ParsedResponsablesSheet {
  const lines = (text ?? '').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length === 0) return { rows: [], withoutResponsable: 0, error: 'La planilla está vacía' }

  const headerLine = lines[0] ?? ''
  const delimiter = detectDelimiter(headerLine)
  const headers = splitLine(headerLine, delimiter).map(normalizeResponsableName)
  const idCol = headers.findIndex((h) => ID_HEADERS.includes(h))
  const respCol = headers.findIndex((h) => RESPONSABLE_HEADERS.includes(h))
  const addrCol = headers.findIndex((h) => ADDRESS_HEADERS.includes(h))
  if (idCol < 0 || respCol < 0) {
    return {
      rows: [], withoutResponsable: 0,
      error: 'No encontré las columnas "property_id" y "responsable" en la primera fila',
    }
  }

  const byId = new Map<string, ResponsableRow>()
  const seenWithout = new Set<string>()
  for (const line of lines.slice(1)) {
    const cells = splitLine(line, delimiter)
    // Los IDs de KiteProp son numéricos; "504.591" o "504591.0" vienen de Excel.
    const id = (cells[idCol] ?? '').replace(/\.0+$/, '').replace(/[^0-9A-Za-z_-]/g, '')
    if (!id) continue
    const responsable = (cells[respCol] ?? '').trim()
    if (!responsable) { seenWithout.add(id); continue }
    byId.set(id, {
      external_id: id,
      responsable,
      address: addrCol >= 0 ? ((cells[addrCol] ?? '').trim() || null) : null,
    })
  }

  let withoutResponsable = 0
  for (const id of seenWithout) if (!byId.has(id)) withoutResponsable++
  return { rows: [...byId.values()], withoutResponsable, error: null }
}

export interface ResponsableCandidate {
  id: string
  full_name: string
  email?: string | null
}

/**
 * Reconoce al usuario por el nombre de la planilla. Orden: nombre completo →
 * nombre de pila → parte local del email. Sólo devuelve un usuario si el match
 * es único: con dos "Andrés" en la org no adivina.
 */
export function matchResponsable(name: string, users: ResponsableCandidate[]): string | null {
  const target = normalizeResponsableName(name)
  if (!target) return null

  // Por niveles: si un nivel encuentra más de un candidato, se corta ahí. Seguir
  // al nivel siguiente sería desempatar por casualidad (dos "Andrés" y justo uno
  // con el email "andres@").
  const tiers: Array<(u: ResponsableCandidate) => boolean> = [
    (u) => normalizeResponsableName(u.full_name) === target,
    (u) => normalizeResponsableName(u.full_name).split(' ')[0] === target,
    (u) => normalizeResponsableName((u.email ?? '').split('@')[0] ?? '') === target,
  ]
  for (const tier of tiers) {
    const hits = users.filter(tier)
    if (hits.length === 1) return hits[0]?.id ?? null
    if (hits.length > 1) return null
  }
  return null
}
