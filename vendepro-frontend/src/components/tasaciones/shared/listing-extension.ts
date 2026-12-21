/**
 * Puente con la extensión de Chrome "Sumar a la tasación" (`vendepro-extension/`).
 *
 * La extensión abre el aviso en el navegador del usuario, donde el portal no lo
 * bloquea, y devuelve su texto y su foto. Si no está instalada, todo sigue como
 * antes: el aviso lo baja el servidor.
 */
const APP = 'vendepro-app'
const EXT = 'vendepro-extension'

/** Abrir un aviso, esperar que cargue y leerlo; incluye la espera si el portal pide una verificación. */
const READ_TIMEOUT_MS = 75_000
const PING_TIMEOUT_MS = 400

export interface ListingPage {
  text: string
  imageUrl: string | null
}

function ask(type: 'ping' | 'read-listing', payload: Record<string, unknown>, timeoutMs: number): Promise<any | null> {
  if (typeof window === 'undefined') return Promise.resolve(null)
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
  return new Promise((resolve) => {
    const finish = (value: any | null) => {
      clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      resolve(value)
    }
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return
      const msg = event.data as any
      if (msg?.source === EXT && msg.id === id) finish(msg)
    }
    const timer = setTimeout(() => finish(null), timeoutMs)
    window.addEventListener('message', onMessage)
    window.postMessage({ source: APP, type, id, ...payload }, window.location.origin)
  })
}

/** ¿Está instalada la extensión en este navegador? */
export async function hasListingExtension(): Promise<boolean> {
  return (await ask('ping', {}, PING_TIMEOUT_MS))?.ok === true
}

/** Lee un aviso abriéndolo en el navegador del usuario. Falla con un mensaje para mostrar. */
export async function readListingInBrowser(url: string): Promise<ListingPage> {
  const res = await ask('read-listing', { url }, READ_TIMEOUT_MS)
  if (!res) throw new Error('La extensión no respondió. Probá de nuevo o pegá una captura.')
  if (!res.ok || typeof res.text !== 'string') throw new Error(res.error ?? 'No se pudo leer el aviso.')
  return { text: res.text, imageUrl: typeof res.imageUrl === 'string' ? res.imageUrl : null }
}
