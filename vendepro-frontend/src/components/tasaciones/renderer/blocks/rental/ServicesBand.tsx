import {
  Camera, FileText, Globe, Megaphone, PencilRuler, Rotate3d, Share2, Sofa, Sparkles, SquarePlay, Users, type LucideIcon,
} from 'lucide-react'
import { ACCENT, BRAND } from './rental-ui'

export interface Service { icon?: string; label: string }

// El ícono se elige solo por lo que dice el servicio, así nadie tiene que
// elegirlo a mano. El campo `icon` de la plantilla, si trae una de estas
// palabras, manda.
const ICONS: Array<[RegExp, LucideIcon]> = [
  [/360|tour|recorrido/, Rotate3d],
  [/foto/, Camera],
  [/video|reel/, SquarePlay],
  [/amobla|muebl|staging/, Sofa],
  [/plano/, PencilRuler],
  [/portal|web|publica/, Globe],
  [/red|social|instagram|tiktok/, Share2],
  [/colega|inmobiliaria|comunidad/, Users],
  [/campa|publicidad|anuncio/, Megaphone],
  [/informe|reporte/, FileText],
]

const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function serviceIcon(service: Service): LucideIcon {
  for (const source of [service.icon, service.label]) {
    if (!source) continue
    const hit = ICONS.find(([re]) => re.test(normalize(source)))
    if (hit) return hit[1]
  }
  return Sparkles
}

/** "Fotografía profesional HDR" → título "Fotografía", bajada "profesional HDR". */
export function splitServiceLabel(label: string): { head: string; tail: string | null } {
  const [head, ...rest] = label.trim().split(/\s+/)
  return { head, tail: rest.length ? rest.join(' ') : null }
}

/** Banda degradada con un ícono por servicio. */
export function ServicesBand({ services }: { services: Service[] }) {
  const cols = services.length <= 5 ? services.length : Math.ceil(services.length / 2)
  return (
    <ul
      className="grid grid-cols-2 gap-x-3 gap-y-6 rounded-[24px] px-5 py-6 text-white sm:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
      style={{
        ['--cols' as string]: cols,
        backgroundImage: `linear-gradient(90deg, ${BRAND} 4%, ${ACCENT} 40%, ${ACCENT} 60%, ${BRAND} 96%)`,
      }}
    >
      {services.map((s) => {
        const Icon = serviceIcon(s)
        const { head, tail } = splitServiceLabel(s.label)
        return (
          <li key={s.label} className="flex flex-col items-center text-center">
            <Icon className="h-10 w-10" strokeWidth={1.25} aria-hidden />
            <span className="mt-2 text-xs font-bold uppercase tracking-wide">{head}</span>
            {tail && <span className="text-[11px] uppercase italic tracking-wide">{tail}</span>}
          </li>
        )
      })}
    </ul>
  )
}
