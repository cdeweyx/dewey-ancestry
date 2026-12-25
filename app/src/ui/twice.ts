// A quick second press on a Close button lands on whatever is under it by then: a picture on the wall, somebody on the map, or the
// Close of the page below. It isn't meant for any of them, so it does nothing. main.tsx loads this first, so it hears every press first.
const CLOSE = '.sheet-x, button[aria-label="Close"], button[aria-label^="Close and "], button[aria-label="Leave Full Screen"]'
let was: { x: number; y: number; at: number } | null = null

for (const kind of ['pointerdown', 'mousedown', 'touchstart', 'click', 'dblclick'] as const) addEventListener(kind, (e) => {
  const at = 'touches' in e ? e.touches[0] : e
  if (!at || (kind === 'click' && !(e as MouseEvent).detail)) return // a key pressed it, and a key is always meant
  if (was && performance.now() - was.at < 400 && Math.hypot(at.clientX - was.x, at.clientY - was.y) < 30) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); return }
  if (kind === 'click') was = (e.target as Element | null)?.closest?.(CLOSE) ? { x: at.clientX, y: at.clientY, at: performance.now() } : null
}, { capture: true, passive: false })
