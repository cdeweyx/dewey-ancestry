/** On the hosted copy a visit ends after a while. Every file then answers 401, and loading the page again brings the password page. */
let leaving = false
/** Nothing of the family shows, or is read out, while this is on. */
const cover = (on: boolean) => { document.documentElement.classList.toggle('covered', on) }
const shut = () => { if (leaving) return; leaving = true; cover(true); location.reload() }
export function watchTheDoor() {
  const real = window.fetch.bind(window)
  window.fetch = async (...a) => { const r = await real(...a); if (r.status === 401 && new URL(r.url || location.href).origin === location.origin) shut(); return r }
  // A picture or a script doesn't say why it failed, so ask.
  addEventListener('error', (e) => {
    const t = e.target, src = t instanceof HTMLImageElement ? t.currentSrc || t.src : t instanceof HTMLScriptElement ? t.src : ''
    if (src && new URL(src, location.href).origin === location.origin) window.fetch(src, { method: 'HEAD' }).catch(() => {})
  }, true)
}

const OUT = '/sign-out', SAY = 'dewey-out', LONGEST = 10_000
/** The door sets this beside the visit's own cookie, and it goes when the visit does. It opens nothing: it's how a tab can tell at once,
 * with nothing to wait for and no connection, that the visit is over. */
const visiting = () => /(?:^|;\s*)__Host-here=/.test(document.cookie)
/** Signing out in one tab closes the others. A tab also looks again whenever somebody comes back to it. Only the hosted copy needs this. */
export function watchTheVisit() {
  const knew = visiting() // a door from before this cookie never set it, so a missing one says nothing
  const look = () => { if (knew && !visiting()) shut() }
  // Only a clear no ends the visit. With no connection there's no answer, and the page stays.
  const ask = () => { window.fetch('visit', { method: 'HEAD', cache: 'no-store' }).catch(() => {}) }
  let until = 0
  const wait = () => { look(); if (leaving) return; if (Date.now() > until) return cover(false); ask(); setTimeout(wait, 250) }
  // Another tab has just asked to sign out. The answer can take a moment, so cover the page now, and open it again only if the visit never ended.
  const told = () => { const waiting = Date.now() < until; until = Date.now() + LONGEST; cover(true); if (!waiting) wait() }

  const back = () => { if (document.visibilityState !== 'visible') return; look(); if (!leaving) ask() }
  document.addEventListener('visibilitychange', back)
  addEventListener('pageshow', (e) => { if (e.persisted) back() })
  ;(window as { cookieStore?: EventTarget }).cookieStore?.addEventListener('change', look)

  const others = 'BroadcastChannel' in window ? new BroadcastChannel(SAY) : null
  if (others) others.onmessage = told
  addEventListener('storage', (e) => { if (e.key === SAY && e.newValue) told() })
  const press = (e: MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest(`a[href="${OUT}"]`) || e.button > 1) return
    others?.postMessage(1)
    try { localStorage.setItem(SAY, String(Date.now())); localStorage.removeItem(SAY) } catch { /* private window */ }
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) told() // it opens in a new tab, so this one is one of the others
  }
  addEventListener('click', press); addEventListener('auxclick', press)
}
