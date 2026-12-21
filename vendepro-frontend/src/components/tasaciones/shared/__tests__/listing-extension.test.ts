import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/api', () => ({ apiFetch: vi.fn() }))
import { apiFetch } from '@/lib/api'
import { extractComparableFromUrl } from '../extract-comparable'
import { hasListingExtension, readListingInBrowser } from '../listing-extension'

const URL_AVISO = 'https://www.zonaprop.com.ar/propiedades/x-1.html'

// jsdom no completa `source` ni `origin` en postMessage: la respuesta se arma como la da Chrome.
const reply = (data: Record<string, unknown>) => window.dispatchEvent(
  new MessageEvent('message', { data: { source: 'vendepro-extension', ...data }, source: window, origin: window.location.origin }),
)

/** Hace de extensión: contesta lo que la página le pide por postMessage. */
function fakeExtension(answer: (msg: any) => Record<string, unknown> | null) {
  const seen: any[] = []
  const onMessage = (e: MessageEvent) => {
    const msg = e.data as any
    if (msg?.source !== 'vendepro-app') return
    seen.push(msg)
    const out = answer(msg)
    if (out) reply({ id: msg.id, ...out })
  }
  window.addEventListener('message', onMessage)
  cleanups.push(() => window.removeEventListener('message', onMessage))
  return seen
}
const cleanups: Array<() => void> = []
const okJson = (fields: unknown) => ({ ok: true, json: async () => ({ fields }) }) as any

afterEach(() => { cleanups.splice(0).forEach((c) => c()); vi.mocked(apiFetch).mockReset() })

describe('extensión de Chrome', () => {
  it('sin extensión: no la detecta y el aviso lo baja el servidor, como antes', async () => {
    vi.mocked(apiFetch).mockResolvedValue(okJson({ price: 100 }))
    expect(await hasListingExtension()).toBe(false)
    await extractComparableFromUrl(URL_AVISO)
    expect(JSON.parse(vi.mocked(apiFetch).mock.calls[0][2]!.body as string)).toEqual({ url: URL_AVISO })
  })

  it('con extensión: manda al servidor el texto y la foto leídos en el navegador', async () => {
    const seen = fakeExtension((m) => m.type === 'ping' ? { ok: true, version: '0.1.0' } : { ok: true, text: 'Depto 3 amb', imageUrl: 'https://img.test/a.jpg' })
    vi.mocked(apiFetch).mockResolvedValue(okJson({ price: 100 }))

    expect(await hasListingExtension()).toBe(true)
    await extractComparableFromUrl(URL_AVISO, 'alquiler')

    expect(seen.find((m) => m.type === 'read-listing')?.url).toBe(URL_AVISO)
    expect(JSON.parse(vi.mocked(apiFetch).mock.calls[0][2]!.body as string)).toEqual({
      url: URL_AVISO, operation: 'alquiler', pageText: 'Depto 3 amb', pageImageUrl: 'https://img.test/a.jpg',
    })
  })

  it('si el portal pide una verificación, muestra ese mensaje y no llama al servidor', async () => {
    fakeExtension((m) => m.type === 'ping' ? { ok: true } : { ok: false, error: 'zonaprop pidió una verificación.' })
    await expect(extractComparableFromUrl(URL_AVISO)).rejects.toThrow('pidió una verificación')
    expect(apiFetch).not.toHaveBeenCalled()
  })

  it('ignora respuestas con otro id', async () => {
    fakeExtension((m) => { reply({ id: 'otro', ok: true, text: 'x' }); return m.type === 'ping' ? { ok: true } : { ok: true, text: 'bueno', imageUrl: null } })
    expect((await readListingInBrowser(URL_AVISO)).text).toBe('bueno')
  })
})
