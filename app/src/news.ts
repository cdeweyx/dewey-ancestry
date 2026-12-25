/** The code and the family file this page came with. Either one is named for what's in it, so a new name is a new release. */
const release = () => ['script[type=module][src]', 'link[data-family]'].flatMap((q) => { const e = document.querySelector(q); return e?.getAttribute('src') ?? e?.getAttribute('href') ?? [] })
export const isNewer = (mine: string[], page: string) => !!mine.length && !!page && mine.some((x) => !page.includes(x))
/** The page as it is on the site now. No answer in 8 seconds, or one that breaks off halfway, is the same as nothing new. */
const newest = async () => { try { const r = await fetch(location.pathname, { cache: 'no-store', signal: AbortSignal.timeout(8000) }); return r.ok ? await r.text() : '' } catch { return '' } }
let asking: Promise<boolean> | null = null, old = false
/** What Try Again does. When there's a newer release and this page couldn't load it by itself, the files it would ask for are gone, so it loads the page. */
export const tryAgain = (ask: () => void) => (old ? location.reload() : ask())
/** Loads the page again when the site has been published since it was opened, which takes away the files it would ask for. Once for each
 * release, so a page that comes back the same can't go around in a circle. Says whether it did. */
export const renew = (): Promise<boolean> => (asking ??= (async () => {
  const mine = release(), now = await newest()
  if (!isNewer(mine, now)) return false
  try { const was = mine.join(); if (sessionStorage.getItem('dewey-renewed') === was) return false; sessionStorage.setItem('dewey-renewed', was) } catch { old = true; return false } // with nowhere to note it, it could go around in a circle, so it's left to Try Again
  location.reload(); return true
})().finally(() => { asking = null }))
/** A file of ours that's gone usually means a new release, whichever view asked for it. */
export function watchForNews() {
  const real = window.fetch.bind(window)
  window.fetch = async (...a) => { const r = await real(...a); if (r.status === 404 && new URL(r.url || location.href).origin === location.origin) void renew(); return r }
}
