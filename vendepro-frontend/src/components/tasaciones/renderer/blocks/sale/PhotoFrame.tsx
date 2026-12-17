'use client'
import { useState } from 'react'
import { Home } from 'lucide-react'

/**
 * Foto de una propiedad. Si no hay, o el portal dejó de servirla, queda un
 * recuadro neutro: nunca el ícono de imagen rota en un informe impreso.
 */
export function PhotoFrame({ src, className = '' }: { src?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  const ok = typeof src === 'string' && /^https?:\/\//i.test(src) && !failed
  if (!ok) {
    return (
      <div className={`flex items-center justify-center bg-gray-200 text-gray-400 ${className}`} aria-hidden>
        <Home className="h-8 w-8" strokeWidth={1.5} />
      </div>
    )
  }
  return (
    <img
      src={src!} alt="" referrerPolicy="no-referrer"
      // La imagen pudo fallar antes de que la página quede interactiva.
      ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setFailed(true) }}
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  )
}
