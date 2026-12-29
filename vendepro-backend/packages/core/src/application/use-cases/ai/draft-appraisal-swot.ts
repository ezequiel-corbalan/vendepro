import type { AppraisalSwot, AppraisalSwotWriter } from '../../ports/services/ai-service'

export interface DraftAppraisalSwotInput {
  operation?: string
  /** Lo que el asesor anotó en la visita. Es la única fuente de lo que no está en los datos. */
  notes?: string | null
  property?: {
    neighborhood?: string | null
    property_type?: string | null
    covered_area?: number | string | null
    total_area?: number | string | null
    rooms?: number | string | null
    age_years?: number | string | null
  }
}

const MIN_NOTES = 10
const MAX_NOTES = 3000
const MAX_ITEMS = 4

const num = (v: unknown): number | null => {
  const n = Number(v)
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) && n > 0 ? n : null
}

/**
 * Limpia la lista de un cuadrante. Un ítem con `[a completar]` o "sin datos"
 * es un hueco disfrazado: se descarta, porque este texto lo lee el propietario.
 */
function cleanItems(list: string[]): string[] {
  return list
    .map((s) => s.replace(/^\s*[-•*·]\s*/, '').replace(/\s+/g, ' ').trim())
    .filter((s) => s.length > 0 && !/[[\]{}]/.test(s) && !/\b(sin datos|no informad[oa]|a (completar|confirmar)|n\/a|null)\b/i.test(s))
    .slice(0, MAX_ITEMS)
}

/**
 * Redacta el FODA de la tasación desde las notas de la visita. No estima
 * precios ni calcula nada: eso es del código.
 */
export class DraftAppraisalSwotUseCase {
  constructor(private readonly writer: AppraisalSwotWriter) {}

  async execute(input: DraftAppraisalSwotInput): Promise<AppraisalSwot> {
    const notes = (input.notes ?? '').trim().slice(0, MAX_NOTES)
    if (notes.length < MIN_NOTES) {
      throw Object.assign(new Error('Anotá dos o tres cosas que viste en la propiedad y lo redactamos.'), { statusCode: 400 })
    }
    const p = input.property ?? {}
    const raw = await this.writer.draftAppraisalSwot({
      operation: input.operation === 'alquiler' ? 'alquiler' : 'venta',
      notes,
      property: {
        neighborhood: p.neighborhood || null,
        property_type: p.property_type || null,
        covered_area: num(p.covered_area),
        total_area: num(p.total_area),
        rooms: num(p.rooms),
        age_years: num(p.age_years),
      },
    })
    const swot = {
      strengths: cleanItems(raw.strengths),
      weaknesses: cleanItems(raw.weaknesses),
      opportunities: cleanItems(raw.opportunities),
      threats: cleanItems(raw.threats),
    }
    if (Object.values(swot).every((l) => l.length === 0)) {
      throw Object.assign(new Error('La IA no devolvió un texto utilizable. Probá de nuevo.'), { statusCode: 502 })
    }
    return swot
  }
}
