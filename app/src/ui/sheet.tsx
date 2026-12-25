import { Fragment, type ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Inset } from '../flight/types.ts'
import { ARRIVE, CALM, LEAVE, Pace, STILL, isStill, resist, settle, type Moving } from '../motion.ts'
import { Icon } from './icons.tsx'
import { fetchEarly } from './viewer.tsx'

/** When the sheet comes up from the bottom. Any other screen has it at the side. The same words are in motion.css. */
const LOW = '(max-width: 760px) and (not ((max-height: 480px) and (min-width: 561px)))'
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)
/** How much of the sheet shows when it isn't pulled up. */
const peek = () => Math.round(Math.max(innerHeight * 0.46, 24.6 * rem()))
/** The sheet goes on this far below the screen, so pulling it past the top never shows its end. In rem, as in motion.css. */
const SPARE = 4
const slid = (y: number) => `translate3d(0,${y}px,0)`
/** The last sheet, when another took its place: where it was, and what was under the name. The new one carries on from there. */
let handed: { y: number | null; at: number; nodes: Element[]; top: number; from: DOMRect | null; high: number; ground: boolean } | null = null

/**
 * A sheet you move with a finger. It follows one to one, and settles with the speed it was let go at. The sheet is always its full height
 * and only slides, so nothing inside is laid out again while it moves. `shut` closes it from a pull down, when it can be closed.
 * It's seen leaving while `leaving` is on, or, when nobody keeps it that long, after it's gone if `quit` says so.
 */
export function usePull({ small, enter, shut, quit, leaving = false }: { small: boolean; enter: boolean; shut?: () => void; quit?(): boolean; leaving?: boolean }) {
  const box = useRef<HTMLElement>(null)
  const [full, setFull] = useState(false)
  const run = useRef<Moving | null>(null)
  const held = useRef<number | null>(null) // where a finger has it, or null when the styles do
  const live = useRef({ full, shut, quit }); live.current = { full, shut, quit }
  const scroller = () => box.current!.querySelector<HTMLElement>(':scope > .sheet-scroll')
  const low = () => small && matchMedia(LOW).matches
  const tall = () => box.current!.offsetHeight - SPARE * rem()
  const rest = (f: boolean) => (f ? 0 : tall() - peek())
  const pos = () => run.current?.now().x[0] ?? held.current ?? rest(live.current.full)
  const put = (y: number | null) => { held.current = y; box.current!.style.transform = y === null ? '' : slid(y) }
  const slide = (from: number, to: number, v: number, end: () => void, k?: number) => { run.current?.stop(); put(to); run.current = settle(box.current!, [from], [to], [v], ([y]) => ({ transform: slid(y) }), () => { run.current = null; end() }, k) }
  const go = (f: boolean, v?: number) => {
    const s = scroller()
    if (!f && s?.scrollTop) s.scrollTo({ top: 0, behavior: isStill() ? 'instant' : 'smooth' })
    if (!low()) return setFull(f)
    const from = pos(), speed = v ?? run.current?.now().v[0] ?? 0, to = rest(f)
    live.current.full = f; setFull(f)
    if (isStill()) { run.current?.stop(); run.current = null; put(null); if (from !== to) s?.animate({ opacity: [0, 1] }, STILL) }
    else if (Math.abs(from - to) > 0.5) slide(from, to, speed, () => put(null))
    else { run.current?.stop(); run.current = null; put(null) }
  }

  const g = useRef<{ id: number; x: number; y: number; from: number; inside: boolean; caught: boolean; moved: boolean; pace: Pace } | null>(null)
  const hush = useRef(0)
  const down = (e: PointerEvent) => {
    if (e.button || g.current || leaving || !low()) return
    // In the text of an open sheet a finger scrolls. Only from its top does a pull down take the sheet along.
    const inside = full && !!(e.target as HTMLElement).closest('.sheet-scroll')
    if (inside && (e.pointerType === 'mouse' || (scroller()?.scrollTop ?? 0) > 0)) return
    const caught = !!run.current, from = pos()
    if (caught) { run.current!.stop(); run.current = null; put(from) }
    g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from, inside, caught, moved: false, pace: new Pace() }
    g.current.pace.add(e)
  }
  const move = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    s.pace.add(e)
    if (!s.moved) {
      const dy = e.clientY - s.y, dx = e.clientX - s.x
      if (Math.abs(dy) < 6 || Math.abs(dy) < Math.abs(dx)) return
      if (s.inside && dy < 0) { g.current = null; if (s.caught) go(live.current.full); return }
      s.moved = true; s.y = e.clientY // from here on, so it doesn't jump by the few pixels it took to be sure
      try { box.current!.setPointerCapture(e.pointerId) } catch { /* the finger is already gone */ }
    }
    const y = s.from + e.clientY - s.y, end = rest(false)
    put(y < 0 ? -resist(-y, SPARE * rem() * 0.8) : y > end && !live.current.shut ? end + resist(y - end, 80) : y)
  }
  const up = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    g.current = null
    if (!s.moved) { if (s.caught) go(live.current.full); return }
    hush.current = e.timeStamp
    const v = e.type === 'pointercancel' ? 0 : s.pace.speed(e)[1], y = pos(), end = rest(false), close = live.current.shut
    if (v < -350) go(true, v)
    else if (close && !leaving && (v > 350 ? y > end - 8 : y > end + Math.min(130, peek() * 0.3))) { slide(y, tall(), v, () => {}); close() } // already on its way while the address changes
    else go(v <= 350 && y < end / 2, v)
  }
  // A pull that began on a button isn't a press of that button.
  const click = (e: MouseEvent) => { if (hush.current && e.timeStamp - hush.current < 80) { e.preventDefault(); e.stopPropagation() } hush.current = 0 }
  // The keyboard can reach what's below the edge of the screen, so the sheet opens to show it.
  const focus = (e: FocusEvent) => { const t = e.target as HTMLElement; if (!live.current.full && low() && t.closest('.sheet-scroll') && t.matches(':focus-visible') && t.getBoundingClientRect().bottom - pos() + rest(false) > innerHeight) go(true) }

  useLayoutEffect(() => {
    const e = box.current!
    // The browser would take a pull down at the top of the text for a scroll. This keeps it ours.
    const touch = (t: TouchEvent) => { const s = g.current; if (!s || !t.cancelable) return; const f = t.touches[0], dy = f.clientY - s.y; if (s.moved || (s.inside && dy > 0 && dy >= Math.abs(f.clientX - s.x))) t.preventDefault() }
    e.addEventListener('touchmove', touch, { passive: false }); e.addEventListener('click', click, true)
    const was = handed; handed = null
    if (enter) { if (isStill()) e.animate({ opacity: [0, 1] }, STILL); else if (low()) slide(tall(), rest(false), 0, () => put(null)) }
    else if (was && performance.now() - was.at < 600) {
      if (was.y !== null && low() && !isStill() && Math.abs(was.y - rest(false)) > 1) slide(was.y, rest(false), 0, () => put(null))
      trade(e, was)
    }
    return () => {
      const from = low() ? { y: pos(), v: run.current?.now().v[0] ?? 0 } : null, home = e.parentElement, top = scroller()?.scrollTop ?? 0, far = tall()
      run.current?.stop(); run.current = null
      if (gone.current) return
      if (!live.current.quit?.()) { handed = { y: from && from.y, at: performance.now(), nodes: [...e.querySelectorAll(':scope > .acts, :scope > .sheet-scroll')], top, from: e.querySelector('.who h2')?.getBoundingClientRect() ?? null, high: e.offsetHeight, ground: e.classList.contains('ground-sheet') }; return }
      if (!home || document.documentElement.dataset.show === 'true') return
      // Only a picture of itself by then: the same one, put back under everything for its way out.
      queueMicrotask(() => {
        if (!home.isConnected) return
        e.inert = true; e.setAttribute('aria-hidden', 'true'); e.classList.remove('full'); e.classList.add('leaving'); home.prepend(e)
        const s = e.querySelector(':scope > .sheet-scroll'); if (s) s.scrollTop = top
        const bye = () => e.remove()
        if (isStill()) e.animate({ opacity: [1, 0] }, { duration: STILL, fill: 'forwards' }).onfinish = bye
        else if (from) { e.style.transform = slid(far); settle(e, [from.y], [far], [from.v], ([y]) => ({ transform: slid(y) }), bye) }
        else e.animate({ opacity: [1, 0], transform: ['none', 'translateX(28px)'] }, { duration: 200, easing: LEAVE, fill: 'forwards' }).onfinish = bye
      })
    }
  }, [])
  // Closing: down from wherever it is, with whatever speed it has. Opened again on the way, it turns around right there.
  const gone = useRef(false), aside = useRef<Animation | null>(null)
  useLayoutEffect(() => {
    const e = box.current!; if (leaving === gone.current) return
    gone.current = leaving; g.current = null
    if (leaving && e.contains(document.activeElement)) (document.activeElement as HTMLElement).blur()
    if (isStill() || !low()) {
      const o = Number(getComputedStyle(e).opacity), still = isStill(), now = getComputedStyle(e).transform
      aside.current?.cancel()
      aside.current = e.animate({ opacity: [o, leaving ? 0 : 1], ...(still ? {} : { transform: leaving ? [now, 'translateX(28px)'] : [now, 'none'] }) }, { duration: still ? STILL : leaving ? 200 : CALM, easing: leaving ? LEAVE : ARRIVE, fill: leaving ? 'forwards' : 'none' })
    } else {
      const now = run.current?.now(), y = pos()
      if (leaving) slide(y, tall(), now?.v[0] ?? 0, () => {}, 26)
      else slide(y, rest(live.current.full), now?.v[0] ?? 0, () => put(null))
    }
  }, [leaving])
  return { box, full, go, on: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onFocusIn: focus } }
}

/** The bar on top. A tap or a key opens the sheet all the way, and again puts it back. */
export const Grip = ({ full, go }: { full: boolean; go(f: boolean): void }) => <button class="grip" onClick={() => go(!full)} aria-expanded={full} aria-label={full ? 'Show less' : 'Show more'}><i /></button>

/** The same person's sheet, somewhere else: down at their town, or back up. The name stays still and only what's under it changes. */
function trade(box: HTMLElement, old: NonNullable<typeof handed>) {
  const name = box.querySelector('.who h2')?.getBoundingClientRect(), still = isStill()
  const under = [...box.querySelectorAll(':scope > .acts, :scope > .sheet-scroll')], was = document.createElement('div')
  was.className = 'sheet-was'; was.inert = true; was.setAttribute('aria-hidden', 'true')
  if (old.ground) was.classList.add('from-ground')
  const top = box.querySelector<HTMLElement>(':scope > .sheet-head')!
  was.style.top = `${top.offsetTop + top.offsetHeight}px`; was.style.bottom = '0'
  if (!under.length) box.style.minHeight = `${old.high}px` // its words are still on their way, so it keeps its size until they're here
  was.append(...old.nodes); box.append(was)
  const s = was.querySelector('.sheet-scroll'); if (s) s.scrollTop = old.top
  was.animate({ opacity: [1, 0] }, { duration: STILL, easing: LEAVE, fill: 'forwards' }).onfinish = () => was.remove()
  const moved = !name || !old.from || Math.abs(name.left - old.from.left) > 2 || Math.abs(name.width - old.from.width) > 2
  for (const e of [...under, box.querySelector('.sheet-x'), ...(moved ? [box.querySelector('.who')] : [])]) e?.animate({ opacity: [0, 1] }, { duration: still ? STILL : 180, delay: still ? 0 : 40, easing: ARRIVE, fill: 'backwards' })
  if (under.length) edge(box, old.high)
}

/** At the side the panel is as tall as its words. Its edge moves to the new height instead of jumping there. */
export function edge(box: HTMLElement, was: number) {
  const now = box.offsetHeight; if (isStill() || Math.abs(now - was) < 3 || matchMedia(LOW).matches) return
  const most = Math.max(now, was), cut = (h: number) => `inset(0 0 ${most - h}px 0 round 1.75rem)`
  box.style.minHeight = `${most}px`
  const done = () => { box.style.minHeight = '' }, a = box.animate({ clipPath: [cut(was), cut(now)] }, { duration: CALM, easing: ARRIVE }); a.onfinish = done; a.oncancel = done
}

/**
 * One person gives way to the next. Going to a parent, both move away from you, up and back in time. Going to a child, both come closer.
 * The new words are in place from the first frame. The old ones are as good as gone before they show, so two names are never read at once.
 */
function change(box: HTMLElement, old: { nodes: Element[]; top: number; high: number }, way: number) {
  box.querySelector(':scope > .sheet-was')?.remove()
  const still = isStill(), was = document.createElement('div')
  was.className = 'sheet-was'; was.inert = true; was.setAttribute('aria-hidden', 'true')
  was.style.top = `${box.querySelector<HTMLElement>(':scope > .grip')?.offsetHeight ?? 0}px`; was.style.height = `${old.high}px`
  was.append(...old.nodes); box.append(was)
  const s = was.querySelector('.sheet-scroll'); if (s) s.scrollTop = old.top
  const from = (d: number) => (still || !d ? 'none' : `translateY(${d * 12}px) scale(${1 + d * 0.03})`)
  was.animate({ opacity: [1, 0], transform: ['none', from(-way)] }, { duration: still ? STILL : 90, easing: LEAVE, fill: 'forwards' }).onfinish = () => was.remove()
  // The head, the family, the button, then the words, and only what's on the screen.
  const parts = [box.querySelector(':scope > .sheet-head > .who'), ...(box.querySelector(':scope > .sheet-scroll')?.children ?? [])].filter((x): x is Element => !!x).map((x) => ({ x, y: x.getBoundingClientRect().top })).filter((p) => p.y < innerHeight).sort((a, b) => a.y - b.y)
  parts.forEach(({ x }, i) => x.animate({ opacity: [0, 1], transform: [from(way), 'none'] }, { duration: still ? STILL : 150, delay: still ? 0 : 70 + Math.min(i, 3) * 25, easing: ARRIVE, fill: 'backwards' }))
  edge(box, old.high)
}

/**
 * Where a person opens. On a computer it's a panel on the right. On a phone it's a sheet from the bottom that you pull up,
 * so the face and the map stay in sight above it.
 */
export function Sheet({ id, small, label, onClose, closeText, onInset, children, head, swap, way = 0, leaving = false }: { id: string; swap?: boolean; /** Closed, and on its way out. It's taken away 300 ms after. */ leaving?: boolean; /** Which way this person is from the last one: 1 is back in time, -1 is toward today. */ way?: number; small: boolean; label: string; onClose(): void; closeText: string; onInset(i: Partial<Inset>): void; head: ComponentChildren; children: ComponentChildren }) {
  const [inPlace] = useState(!!swap) // taking over from the sheet on the ground, so it's simply there
  const { box, full, go, on } = usePull({ small, enter: !inPlace, shut: onClose, leaving })
  // The last person's words, taken just before they're replaced.
  const shown = useRef(id), old = useRef<{ nodes: Element[]; top: number; high: number } | null>(null)
  if (shown.current !== id) { shown.current = id; const e = box.current; if (e) old.current = { nodes: [...e.querySelectorAll(':scope > .sheet-head, :scope > .sheet-scroll')], top: e.querySelector(':scope > .sheet-scroll')?.scrollTop ?? 0, high: e.offsetHeight } }
  useLayoutEffect(() => { const o = old.current; old.current = null; if (o) change(box.current!, o, way); if (full) go(false) }, [id])
  // The face opens into its picture, so a small copy of that is fetched as soon as the sheet has settled.
  useEffect(() => { const t = setTimeout(() => fetchEarly(box.current?.querySelector<HTMLElement>(':scope > .sheet-head .who-face') ?? null), 600); return () => clearTimeout(t) }, [id])
  useEffect(() => {
    if (leaving) return // the map has the whole screen again from the moment it's closed
    const e = box.current!
    const tell = () => { const beside = innerWidth > innerHeight && small; onInset(small && !beside ? { bottom: peek() + 8, right: 0 } : { right: e.offsetWidth + 24, bottom: 0 }) }
    tell(); const o = new ResizeObserver(tell); o.observe(e); addEventListener('resize', tell)
    return () => { o.disconnect(); removeEventListener('resize', tell); onInset({ right: 0, bottom: 0 }) }
  }, [small, id, leaving])
  return (
    <section ref={box} inert={leaving || undefined} class={`sheet pane${inPlace ? ' in-place' : ''}${full ? ' full' : ''}`} data-g={small ? undefined : '30,.95,.62'} aria-label={label} data-way={way} {...on}>
      {small && <Grip full={full} go={go} />}
      <Fragment key={id}>
        <div class="sheet-head">{head}<button class="icon-btn sheet-x" onClick={onClose} aria-label={closeText}><Icon name="close" /></button></div>
        <div class="sheet-scroll" tabIndex={-1}>{children}</div>
      </Fragment>
    </section>
  )
}
