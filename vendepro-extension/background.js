// Abre el aviso en una pestaña del usuario, lee su texto y su foto, y la cierra.
// Para el portal es una visita común: por eso no lo bloquea como al servidor.

// Misma lista que el backend (extract-comparable-from-url.ts). Un test la compara.
const PORTALS = [
  'zonaprop.com.ar',
  'argenprop.com',
  'mercadolibre.com.ar',
  'properati.com.ar',
  'remax.com.ar',
  'inmoclick.com.ar',
  'buscainmueble.com',
]

const LOAD_TIMEOUT_MS = 25000
/** Espera después de cargar: varios portales completan el aviso con JavaScript. */
const SETTLE_MS = 1500
const MAX_TEXT = 24000
/** Cuánto se espera a que la persona resuelva el "no soy un robot". */
const VERIFY_WAIT_MS = 30000

function isPortal(hostname) {
  const h = hostname.toLowerCase().replace(/^www\./, '')
  return PORTALS.some((p) => h === p || h.endsWith('.' + p))
}

function waitForLoad(tabId) {
  return new Promise((resolve) => {
    const done = (ok) => {
      clearTimeout(timer)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      chrome.tabs.onRemoved.removeListener(onRemoved)
      resolve(ok)
    }
    const onUpdated = (id, info) => { if (id === tabId && info.status === 'complete') done(true) }
    const onRemoved = (id) => { if (id === tabId) done(false) }
    const timer = setTimeout(() => done(true), LOAD_TIMEOUT_MS)
    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.tabs.onRemoved.addListener(onRemoved)
    chrome.tabs.get(tabId).then((t) => { if (t.status === 'complete') done(true) }, () => done(false))
  })
}

/** Corre DENTRO de la pestaña del aviso. No puede usar nada de este archivo. */
function readPage(maxText) {
  const text = (document.body?.innerText ?? '').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
  const structured = [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => s.textContent.trim()).filter(Boolean).join('\n')

  const meta = document.querySelector('meta[property="og:image:secure_url"], meta[property="og:image"], meta[name="og:image"]')
  let imageUrl = meta?.getAttribute('content') ?? null
  if (!imageUrl) {
    const big = [...document.images].find((i) => i.naturalWidth >= 400 && i.naturalHeight >= 250)
    imageUrl = big?.currentSrc ?? null
  }

  // Un aviso real trae mucho más texto que esto: debajo, es una verificación o una página vacía.
  const challenge = text.length < 400

  // Código HTTP con el que respondió el portal (403 = rechazó la visita, 404 = aviso dado de baja).
  const status = performance.getEntriesByType('navigation')[0]?.responseStatus ?? 0

  const body = structured ? `${text.slice(0, maxText - 6000)}\n\n[datos estructurados]\n${structured}` : text
  return { text: body.slice(0, maxText), imageUrl: imageUrl && /^https:\/\//i.test(imageUrl) ? imageUrl : null, challenge, status }
}

async function readListing(rawUrl) {
  let url
  try { url = new URL(rawUrl) } catch { return { ok: false, error: 'Ese link no es una URL válida.' } }
  if (url.protocol !== 'https:' || !isPortal(url.hostname)) {
    return { ok: false, error: 'Ese portal todavía no se lee con la extensión.' }
  }

  const tab = await chrome.tabs.create({ url: url.toString(), active: false })
  let keepTab = false
  try {
    if (!(await waitForLoad(tab.id))) return { ok: false, error: 'La pestaña del aviso se cerró antes de leerlo.' }
    await new Promise((r) => setTimeout(r, SETTLE_MS))

    const read = async () =>
      (await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage, args: [MAX_TEXT] }))[0]?.result
    let page = await read()
    if (!page) return { ok: false, error: 'No se pudo leer el aviso.' }

    if (page.status === 404 || page.status === 410) {
      return { ok: false, error: 'El aviso ya no está publicado o el link está mal.' }
    }
    if (page.status === 403 || page.status === 429) {
      return { ok: false, error: `${url.hostname} rechazó la visita. Abrí el aviso vos en una pestaña y volvé a leer el link, o pegá una captura.` }
    }
    if (page.challenge) {
      // La verificación la resuelve la persona: se le pone la pestaña delante y se espera.
      await chrome.tabs.update(tab.id, { active: true })
      const until = Date.now() + VERIFY_WAIT_MS
      while (page.challenge && Date.now() < until) {
        await new Promise((r) => setTimeout(r, 1500))
        page = (await read().catch(() => null)) ?? page
      }
    }
    if (page.challenge) {
      keepTab = true
      return { ok: false, error: `${url.hostname} pidió una verificación. Resolvela en la pestaña que quedó abierta y volvé a leer el link.` }
    }
    return { ok: true, text: page.text, imageUrl: page.imageUrl }
  } catch {
    return { ok: false, error: `No se pudo leer ${url.hostname}. Probá de nuevo o pegá una captura.` }
  } finally {
    if (!keepTab) await chrome.tabs.remove(tab.id).catch(() => {})
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // Sólo el puente (bridge.js) habla con este archivo, y sólo corre en VendéPro.
  if (sender.id !== chrome.runtime.id || msg?.type !== 'read-listing') return false
  readListing(msg.url).then(sendResponse, () => sendResponse({ ok: false, error: 'No se pudo leer el aviso.' }))
  return true
})
