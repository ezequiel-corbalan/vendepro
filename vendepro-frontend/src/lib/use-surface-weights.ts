import { useEffect, useState } from 'react'
import { apiFetch } from './api'
import { DEFAULT_SURFACE_WEIGHTS, isValidWeights, type SurfaceWeights } from './surface-weights'

/** Pesos con los que la inmobiliaria pondera la superficie (Configuración → Marca). */
export function useOrgSurfaceWeights(): SurfaceWeights {
  const [weights, setWeights] = useState<SurfaceWeights>(DEFAULT_SURFACE_WEIGHTS)
  useEffect(() => {
    apiFetch('admin', '/org-settings').then(r => r.json() as Promise<any>).then(d => {
      if (isValidWeights(d.surface_weights)) setWeights(d.surface_weights)
    }).catch(() => { /* fallback al default */ })
  }, [])
  return weights
}
