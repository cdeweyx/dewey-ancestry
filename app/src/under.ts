// The part of the page behind an iPhone's own bar. styles/under.css says how it works, and when it's on.
const px = (name: string) => parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)) || 0
/** How much of the page is drawn below the window: some in Safari on an iPhone held upright, and none anywhere else. */
export const sink = () => px('--sink')
/** How far a phone's sheet goes on under the window. */
export const below = () => px('--below')

/** The map as the window shows it, without what's drawn below, for the land that carries on from its last picture. */
export function inWindow<T extends { sim(s: number, f?: number): void }>(canvas: HTMLCanvasElement, map: T): { canvas: HTMLCanvasElement; flight: T } {
  if (canvas.clientHeight <= canvas.parentElement!.clientHeight) return { canvas, flight: map }
  const cut = document.createElement('canvas'), g = cut.getContext('2d')!
  // The map can change its own size each time it draws, so this measures again each time too.
  const draw = () => {
    const w = canvas.width, h = Math.round((canvas.height * canvas.parentElement!.clientHeight) / canvas.clientHeight)
    if (cut.width !== w) cut.width = w
    if (cut.height !== h) cut.height = h
    g.drawImage(canvas, 0, 0)
  }
  return { canvas: cut, flight: { ...map, sim(s: number, f?: number) { map.sim(s, f); draw() } } }
}

const scrolls = (e: Element) => { const s = getComputedStyle(e), on = (v: string) => v === 'auto' || v === 'scroll'; return (on(s.overflowY) && e.scrollHeight > e.clientHeight + 1) || (on(s.overflowX) && e.scrollWidth > e.clientWidth + 1) }
/** Whether a finger that starts here has something of its own to move: a list, a row of pictures, or the box you type in. */
const owns = (e: Element | null) => { for (; e && e !== document.body; e = e.parentElement) if (e.matches('input') || scrolls(e)) return true; return false }

/** The page is longer than the window only for Safari's sake, so it always sits at its top. */
export function runOn() {
  if (!CSS.supports('-webkit-touch-callout', 'none')) return
  const root = document.documentElement, eye = window.visualViewport
  const size = () => { if (sink()) root.style.setProperty('--tall', `${root.clientHeight}px`); else root.style.removeProperty('--tall') }
  size(); addEventListener('resize', size)
  history.scrollRestoration = 'manual'
  const near = () => (eye?.scale ?? 1) > 1.01
  // Safari moves the page to keep the box you type in clear of the keyboard, and you may have zoomed in to read. Neither is touched until you've finished.
  const back = () => { if (sink() && !near() && !document.activeElement?.matches('input') && (scrollY || (eye?.offsetTop ?? 0) > 0.5)) scrollTo(0, 0) }
  for (const on of ['scroll', 'pageshow', 'resize', 'keyup']) addEventListener(on, back, { passive: true })
  eye?.addEventListener('resize', back)
  addEventListener('focusout', () => { for (const t of [60, 400]) setTimeout(back, t) }) // the keyboard takes a moment to go
  // One finger never drags the page itself. Two still zoom in, and what scrolls by itself still does.
  let own = true
  addEventListener('touchstart', (e) => { own = !sink() || e.touches.length > 1 || near() || owns(e.target as Element) }, { passive: true, capture: true })
  addEventListener('touchmove', (e) => { if (!own && e.cancelable && e.touches.length < 2) e.preventDefault() }, { passive: false })
}
