import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import { Pace, STILL, isStill, resist, settle, type Moving } from '../../motion.ts'
import { Icon } from '../../ui/icons.tsx'

const slid = (y: number) => `translate3d(0,${y}px,0)`
/** One moment on a phone: a sheet over the rows, as tall as what it says. A pull down from its top closes it, and so do the ×, Back and Escape. */
export function MomentSheet({ label, year, leaving, covered, onClose, children }: { label: string; year: number; /** closed, and on its way out */ leaving: boolean; /** somebody's page is open over it */ covered: boolean; onClose(): void; children: ComponentChildren }) {
  const box = useRef<HTMLElement>(null), shut = useRef<HTMLButtonElement>(null), inner = useRef<HTMLDivElement>(null), run = useRef<Moving | null>(null), held = useRef(0), speed = useRef(0)
  const g = useRef<{ id: number; x: number; y: number; from: number; moved: boolean; pace: Pace } | null>(null), hush = useRef(0)
  const pos = () => run.current?.now().x[0] ?? held.current, tall = () => Math.max(box.current!.offsetHeight, innerHeight - box.current!.offsetTop) // held sideways it ends above the row, and goes all the way down
  const put = (y: number) => { held.current = y; box.current!.style.transform = y ? slid(y) : '' }
  const slide = (from: number, to: number, v: number) => { run.current?.stop(); put(to); run.current = settle(box.current!, [from], [to], [v], ([y]) => ({ transform: slid(y) }), () => { run.current = null }) }

  useLayoutEffect(() => {
    const e = box.current!
    if (isStill()) e.animate({ opacity: [0, 1] }, STILL); else slide(tall(), 0, 0)
    // The browser would take a pull down at the top for a scroll. This keeps it ours.
    const touch = (t: TouchEvent) => { const s = g.current; if (s && t.cancelable && (s.moved || t.touches[0].clientY - s.y > 0)) t.preventDefault() }
    const click = (c: MouseEvent) => { if (hush.current && c.timeStamp - hush.current < 80) { c.preventDefault(); c.stopPropagation() } hush.current = 0 } // a pull that began on a button isn't a press
    e.addEventListener('touchmove', touch, { passive: false }); e.addEventListener('click', click, true)
    return () => { run.current?.stop() }
  }, [])
  // The words fade out before the row at the bottom, until the last of them is up.
  // The × holds still, so once the title gets up to it the words fade out below it instead of going under it, and the year stays beside it.
  const look = () => {
    const e = inner.current, title = e?.querySelector('h2'); if (!e || !title) return
    box.current!.toggleAttribute('data-end', e.scrollHeight - e.scrollTop - e.clientHeight < 8)
    box.current!.toggleAttribute('data-past', e.scrollTop > 0 && title.getBoundingClientRect().top < shut.current!.getBoundingClientRect().bottom + 4)
  }
  useLayoutEffect(() => { look(); const o = new ResizeObserver(look); o.observe(inner.current!); for (const c of inner.current!.children) o.observe(c); return () => o.disconnect() }, [])
  useLayoutEffect(() => {
    if (!leaving) return
    g.current = null
    if (isStill()) box.current!.animate({ opacity: [1, 0] }, { duration: STILL, fill: 'forwards' }); else slide(pos(), tall(), speed.current)
  }, [leaving])
  useEffect(() => {
    if (leaving || covered) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=dialog]')) { e.preventDefault(); onClose() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const down = (e: PointerEvent) => {
    if (e.button || g.current || leaving || inner.current!.scrollTop > 0 || (e.pointerType === 'mouse' && !(e.target as Element).closest('.tl-grip'))) return
    const from = pos(); run.current?.stop(); run.current = null; put(from)
    g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from, moved: false, pace: new Pace() }; g.current.pace.add(e)
  }
  const move = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    s.pace.add(e)
    if (!s.moved) {
      const dy = e.clientY - s.y, dx = e.clientX - s.x
      if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(dx)) return
      if (dy < 0) { g.current = null; if (s.from) slide(s.from, 0, 0); return }
      s.moved = true; s.y = e.clientY
      try { box.current!.setPointerCapture(e.pointerId) } catch { /* the finger is already gone */ }
    }
    const y = s.from + e.clientY - s.y; put(y < 0 ? -resist(-y, 40) : y)
  }
  const up = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    g.current = null
    if (!s.moved) { if (s.from) slide(pos(), 0, 0); return }
    hush.current = e.timeStamp
    const v = e.type === 'pointercancel' ? 0 : s.pace.speed(e)[1], y = pos()
    if (v > 350 || (v > -350 && y > tall() / 3)) { speed.current = v; onClose() } else if (isStill()) put(0); else slide(y, 0, v)
  }
  return (
    <>
      <div class={`dw-dim tl-dim${leaving || covered ? ' tl-gone' : ''}`} aria-hidden="true" onClick={onClose} />
      <section ref={box} class={`dw-sheet is-beside tl-sheet${covered ? ' tl-covered' : ''}${leaving ? ' is-leaving' : ''}`} aria-label={label} inert={leaving || covered || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <button ref={shut} class="tl-close dw-glass dw-tap" aria-label="Close and Go Back to the Timeline" onClick={onClose}><Icon name="close" /></button>
        <p class="tl-at dw-part" aria-hidden="true">{year}</p>
        <div class="tl-inner" ref={inner} onScroll={look}>
          <i class="tl-grip" aria-hidden="true" />
          {children}
        </div>
        <i class="dw-dim" aria-hidden="true" />
      </section>
    </>
  )
}
