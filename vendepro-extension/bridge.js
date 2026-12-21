// Puente entre la página de VendéPro y la extensión.
// La página no conoce el ID de la extensión: le habla con window.postMessage y
// este script reenvía el pedido. Sólo se inyecta en VendéPro (ver manifest).
const APP = 'vendepro-app'
const EXT = 'vendepro-extension'

window.addEventListener('message', async (event) => {
  if (event.source !== window || event.origin !== window.location.origin) return
  const msg = event.data
  if (!msg || msg.source !== APP || typeof msg.id !== 'string') return

  const reply = (payload) => window.postMessage({ source: EXT, id: msg.id, ...payload }, window.location.origin)

  if (msg.type === 'ping') {
    reply({ ok: true, version: chrome.runtime.getManifest().version })
    return
  }
  if (msg.type !== 'read-listing') return
  try {
    reply(await chrome.runtime.sendMessage({ type: 'read-listing', url: msg.url }))
  } catch {
    // Pasa cuando la extensión se actualizó y la pestaña quedó con el script viejo.
    reply({ ok: false, error: 'La extensión se actualizó. Recargá la página y probá de nuevo.' })
  }
})
