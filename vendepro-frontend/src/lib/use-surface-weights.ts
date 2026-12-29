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

/** Si la inmobiliaria cargó su logo. `null` mientras no se sabe: no se avisa de más. */
export function useOrgHasLogo(): boolean | null {
  const [has, setHas] = useState<boolean | null>(null)
  useEffect(() => {
    apiFetch('admin', '/org-settings').then(r => r.json() as Promise<any>).then(d => {
      if (d && typeof d === 'object' && 'logo_url' in d) setHas(!!d.logo_url)
    }).catch(() => { /* sin dato no se avisa */ })
  }, [])
  return has
}
