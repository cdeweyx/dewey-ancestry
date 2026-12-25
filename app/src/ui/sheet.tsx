import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Inset } from '../flight/types.ts'
import { Icon } from './icons.tsx'

/**
 * Where a person opens. On a computer it's a panel on the right. On a phone it's a sheet from the bottom that you pull up,
 * so the face and the map stay in sight above it.
 */
export function Sheet({ id, small, label, onClose, closeText, onInset, children, head, swap }: { id: string; swap?: boolean; small: boolean; label: string; onClose(): void; closeText: string; onInset(i: Partial<Inset>): void; head: ComponentChildren; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)
  const [inPlace] = useState(!!swap) // taking over from the sheet on the ground, so it's simply there
  const [pull, setPull] = useState<number | null>(null)
  useEffect(() => { setFull(false); scroll.current?.scrollTo(0, 0) }, [id])
  useEffect(() => {
    const e = box.current!
    const tell = () => { const b = e.getBoundingClientRect(); const beside = innerWidth > innerHeight && small; onInset(small && !beside ? { bottom: peek() + 8, right: 0 } : { right: b.width + 24, bottom: 0 }) }
    tell(); const o = new ResizeObserver(tell); o.observe(e); addEventListener('resize', tell)
    return () => { o.disconnect(); removeEventListener('resize', tell); onInset({ right: 0, bottom: 0 }) }
  }, [small, id])
  const peek = () => Math.round(Math.max(innerHeight * 0.46, 24.6 * parseFloat(getComputedStyle(document.documentElement).fontSize)))
  const g = useRef<{ y: number; h: number; moved: boolean; t: number } | null>(null)
  const down = (e: PointerEvent) => { if (!small || innerWidth > innerHeight) return; if (full && (e.target as HTMLElement).closest('.sheet-scroll')) return; g.current = { y: e.clientY, h: box.current!.offsetHeight, moved: false, t: e.timeStamp } }
  const move = (e: PointerEvent) => { const s = g.current; if (!s) return; const d = s.y - e.clientY; if (!s.moved && Math.abs(d) < 7) return; if (!s.moved) { s.moved = true; box.current!.setPointerCapture(e.pointerId) } setPull(Math.min(innerHeight * 0.92, Math.max(90, s.h + d))) }
  const up = (e: PointerEvent) => {
    const s = g.current; g.current = null; if (!s?.moved) return
    const d = s.y - e.clientY, fast = Math.abs(d) / Math.max(1, e.timeStamp - s.t) > 0.5
    setPull(null)
    if (d > 0 && (fast || d > 60)) setFull(true)
    else if (d < 0 && (fast || d < -60)) { if (full) { setFull(false); scroll.current?.scrollTo(0, 0) } else onClose() }
  }
  return (
    <section ref={box} class={`sheet pane${inPlace ? ' in-place' : ''}${full ? ' full' : ''}${pull !== null ? ' pulling' : ''}`} data-g="30,.95,.62" style={pull !== null ? { height: `${pull}px` } : undefined} aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { g.current = null; setPull(null) }}>
      {small && <button class="grip" onClick={() => setFull(!full)} aria-expanded={full} aria-label={full ? 'Show less' : 'Show more'}><i /></button>}
      <div class="sheet-head">{head}<button class="icon-btn sheet-x" onClick={onClose} aria-label={closeText}><Icon name="close" /></button></div>
      <div class="sheet-scroll" ref={scroll} tabIndex={-1}>{children}</div>
    </section>
  )
}
