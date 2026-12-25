// A quick second press on Close, or beside something to close it, lands on whatever is under it by then: a picture on the wall, somebody on the map, or the
// Close of the page below. It isn't meant for any of them, so it does nothing. main.tsx loads this first, so it hears every press first.
const CLOSE = '.sheet-x, button[aria-label="Close"], button[aria-label^="Close and "], button[aria-label="Leave Full Screen"], [data-close]' // the last is a Close that's a word
const BESIDE = '.dw-dim, .dw-over' // the cloth behind what's open
let was: { x: number; y: number; at: number } | null = null

for (const kind of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick'] as const) addEventListener(kind, (e) => {
  const at = 'touches' in e ? e.touches[0] : e
  if (!at || (kind === 'click' && !(e as MouseEvent).detail)) return // a key pressed it, and a key is always meant
  if (was && performance.now() - was.at < 400 && Math.hypot(at.clientX - was.x, at.clientY - was.y) < 30) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); return }
  const on = e.target instanceof Element ? e.target : null
  if (kind === 'click') was = on?.closest(CLOSE) || on?.matches(BESIDE) ? { x: at.clientX, y: at.clientY, at: performance.now() } : null
}, { capture: true, passive: false })
