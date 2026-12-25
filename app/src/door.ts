/** On the hosted copy a visit ends after a while. Every file then answers 401, and loading the page again brings the password page. Signing out in
 * another tab ends it too: public/first.js listens for that, since it has to before the first picture shows, and it's what covers and reloads the page. */
const shut = () => (window as { visit?: { shut(): void } }).visit?.shut()
export function watchTheDoor() {
  const real = window.fetch.bind(window)
  window.fetch = async (...a) => { const r = await real(...a); if (r.status === 401 && new URL(r.url || location.href).origin === location.origin) shut(); return r }
  // A picture or a script doesn't say why it failed, so ask.
  addEventListener('error', (e) => {
    const t = e.target, src = t instanceof HTMLImageElement ? t.currentSrc || t.src : t instanceof HTMLScriptElement ? t.src : ''
    if (src && new URL(src, location.href).origin === location.origin) window.fetch(src, { method: 'HEAD' }).catch(() => {})
  }, true)
}
