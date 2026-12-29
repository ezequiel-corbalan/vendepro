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

// Afirmaciones sobre el mercado o la zona que nadie anotó. El prompt las prohíbe
// y esto es la red: si el ítem habla de demanda, valorización, etc. y las notas
// no, se descarta. Lo lee el propietario: no se afirma lo que no consta.
const MARKET_CLAIMS: Array<[RegExp, RegExp]> = [
  [/demanda/i, /demanda|buscad/i],
  [/\bbuscad[oa]s?\b|\bcotizad[oa]s?\b|\bcodiciad[oa]s?\b/i, /buscad|cotizad|codiciad|demanda/i],
  [/valoriz|plusval|revaloriz/i, /valoriz|plusval/i],
  [/en crecimiento|en expansi[oó]n|en desarrollo|en auge|tendencia/i, /crecimiento|expansi|desarrollo|auge|tendencia/i],
  [/\bmercado\b|\boferta\b|\bcompetencia\b/i, /mercado|oferta|competencia/i],
  [/\bsegur[oa]\b|seguridad/i, /segur/i],
  [/rentabil|inversi[oó]n|inversor/i, /rentabil|inversi|inversor/i],
]
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

/** true si el ítem afirma algo del mercado o la zona que las notas no dicen. */
export function claimsBeyondNotes(item: string, notes: string): boolean {
  const i = plain(item)
  const n = plain(notes)
  return MARKET_CLAIMS.some(([claim, support]) => claim.test(i) && !support.test(n))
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
    const grounded = (list: string[]) => cleanItems(list.filter((s) => !claimsBeyondNotes(s, notes)))
    const swot = {
      strengths: grounded(raw.strengths),
      weaknesses: grounded(raw.weaknesses),
      opportunities: grounded(raw.opportunities),
      threats: grounded(raw.threats),
    }
    if (Object.values(swot).every((l) => l.length === 0)) {
      throw Object.assign(new Error('La IA no devolvió un texto utilizable. Probá de nuevo.'), { statusCode: 502 })
    }
    return swot
  }
}
