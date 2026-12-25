import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Pace, resist } from '../../motion.ts'
import { Icon } from '../../ui/icons.tsx'

/** How far down, or how fast, a pull has to go to close it. */
const FAR = 120, FAST = 450, AWAY = 260, PAST = 70

/** What a place opens in. On a phone it's a sheet over the list, which stays where it was. On a computer it's glass at the side, with the map beside it. `id` is what's open, or nothing. It's kept a moment after it closes, so it can be seen leaving. */
export function PlaceSheet({ id, name, small, still, onClose, children }: { id: string; name: string; small: boolean; still: boolean; onClose(): void; children: ComponentChildren }) {
  const last = useRef<{ id: string; name: string; children: ComponentChildren } | null>(null), [, again] = useState(0), [past, setPast] = useState(false)
  if (id) last.current = { id, name, children }
  useEffect(() => { if (id || !last.current) return; const t = setTimeout(() => { last.current = null; again((n) => n + 1) }, AWAY); return () => clearTimeout(t) }, [id])
  const box = useRef<HTMLElement>(null), now = last.current, leaving = !id

  // On a phone the top of it follows a finger down, and closes it or goes back.
  const g = useRef<{ id: number; y: number; moved: boolean; pace: Pace } | null>(null), put = (y: number) => { if (box.current) box.current.style.transform = y ? `translateY(${y}px)` : '' }
  const down = (e: PointerEvent) => { if (!small || e.button || g.current || leaving || !(e.target as Element).closest('.pl-grip, .pl-place:not(.pl-crossings) > .pl-head') || (e.target as Element).closest('button')) return; g.current = { id: e.pointerId, y: e.clientY, moved: false, pace: new Pace() }; g.current.pace.add(e) }
  const move = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    s.pace.add(e); const y = e.clientY - s.y
    if (!s.moved) { if (Math.abs(y) < 6) return; s.moved = true; try { box.current!.setPointerCapture(e.pointerId) } catch { /* it already let go */ } }
    put(y < 0 ? -resist(-y, 24) : y)
  }
  const up = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    g.current = null; if (!s.moved) return
    const y = e.clientY - s.y, v = e.type === 'pointerup' ? s.pace.speed(e)[1] : 0
    if (e.type === 'pointerup' && y > 0 && (y > FAR || v > FAST)) return onClose()
    const from = box.current!.style.transform; put(0)
    if (!still) box.current!.animate({ transform: [from, 'none'] }, { duration: AWAY, easing: 'cubic-bezier(.22, 1, .36, 1)' })
  }
  // Opened again while it was leaving: back to its place. A new page starts at its top.
  useLayoutEffect(() => { if (id) { put(0); setPast(false) } }, [id])
  if (!now) return null
  return (
    <>
      {small && <div class={`dw-dim pl-dim${leaving ? ' is-leaving' : ''}`} onClick={leaving ? undefined : onClose} />}
      <section ref={box} class={`${small ? 'dw-sheet' : 'dw-glass is-read'} pl-sheet${leaving ? ' is-leaving' : ''}${past ? ' is-past' : ''}`} aria-label={now.name} inert={leaving || undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {small && <i class="pl-grip" aria-hidden="true" />}
        <p class="pl-past dw-part" aria-hidden="true">{now.name}</p>
        <button class={`${small ? 'dw-glass ' : ''}dw-tap pl-close`} aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        <div class="pl-sheet-in" key={now.id} onScroll={(e) => setPast(e.currentTarget.scrollTop > PAST)}>{now.children}</div>
      </section>
    </>
  )
}
