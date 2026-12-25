import type { RefObject } from 'preact'
import { useEffect } from 'preact/hooks'

/** Tells the fades over a long page where it is: `data-end` at its end, so the last line can be read, and `data-moved` once it has moved. */
export function useEnds(box: RefObject<HTMLElement | null>, on: unknown[]) {
  const look = () => { const b = box.current; if (!b) return; b.toggleAttribute('data-end', b.scrollHeight - b.scrollTop - b.clientHeight < 8); b.toggleAttribute('data-moved', b.scrollTop > 4) }
  useEffect(() => { look(); const o = new ResizeObserver(look); o.observe(box.current!); for (const c of box.current!.children) o.observe(c); return () => o.disconnect() }, on)
  return look
}
