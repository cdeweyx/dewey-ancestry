import { useRef } from 'preact/hooks'

/** Where a moment stands across the screen, in pixels: where it starts, and where its story does and ends. */
export interface Place { edge: number; from: number; to: number }
/** How a story gets clear of whatever's open at its right, which leaves everything up to `clear`. A window with room enough moves the whole moment. Otherwise the story goes over
 *  the year and the names, and in a small window it's narrower as well. With less than `least` left there's nothing to read in, so it stays where it is. */
export function slideFor({ edge, from, to }: Place, clear: number, least: number): { by: number; whole: boolean; wide: number | null } {
  const over = to - clear
  if (over <= 0 || clear - 16 < least) return { by: 0, whole: true, wide: null }
  if (from - over < 16) return { by: from - 16, whole: false, wide: Math.round(clear - 16) }
  return { by: over, whole: edge - over >= 16, wide: null }
}

/** Lays a list out again with what's being read left at its height. The same thing holds still on the way back, unless the list was scrolled in between. */
export function useHold() {
  const kept = useRef<{ el: Element; at: number } | null>(null)
  return (box: HTMLElement, find: () => Element | null | undefined, change: () => void) => {
    const last = kept.current, el = last && last.el.isConnected && Math.abs(last.at - box.scrollTop) < 1 ? last.el : find(), was = el?.getBoundingClientRect().top ?? 0
    change()
    const moved = el ? el.getBoundingClientRect().top - was : 0
    if (moved) box.scrollTop += moved
    kept.current = el ? { el, at: box.scrollTop } : null
  }
}
