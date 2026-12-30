import { Fragment, type ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Inset } from '../flight/types.ts'
import { ARRIVE, GLASS, LEAVE, OPEN, Pace, SHUT, STILL, isStill, resist, settle, type Moving } from '../motion.ts'
import { came } from '../route.ts'
import { longest } from '../data/words.ts'
import { below } from '../under.ts'
import { Icon } from './icons.tsx'

/** When the sheet comes up from the bottom. Any other screen has it at the side. The same words are in panel.css. */
export const LOW = '(max-width: 760px) and (not ((max-height: 480px) and (min-width: 561px)))'
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)
/** How much of the sheet shows when it isn't pulled up. */
const peek = () => Math.round(Math.max(innerHeight * 0.46, 24.6 * rem()))
/** Whether a phone's sheet has more than what shows of it. */
export const moreBelow = (e: HTMLElement) => !matchMedia(LOW).matches || e.offsetHeight - below() > peek() + 1
/** What scrolls in a sheet. A view that brings its own sheet marks it with `data-scroll`, since it can't use the site's own class name. */
const SCROLLS = ':is(.sheet-scroll, [data-scroll])'
const slid = (y: number) => `translate3d(0,${y}px,0)`
/** The last sheet, when another took its place: where it was, and what was on it. The new one carries on from there. */
let handed: { y: number | null; at: number; nodes: Element[]; top: number; high: number } | null = null
/** What was pressed last, so a panel can grow from there and go back to it. */
let last = { x: 0, y: 0, at: -1e9 }
addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY, at: performance.now() } }, true)
/** From how far a panel grows, as a share of its size. */
const SMALL = 0.94

/**
 * A sheet you move with a finger. It follows one to one, and settles with the speed it was let go at. The sheet is always its full height
 * and only slides, so nothing inside is laid out again while it moves. `shut` closes it from a pull down, when it can be closed.
 * It's seen leaving while `leaving` is on, or, when nobody keeps it that long, after it's gone if `quit` says so.
 */
export function usePull({ small, enter, shut, quit, fill = false, leaving = false }: { small: boolean; /** On a phone it has the whole screen, and a pull down from its top closes it. */ fill?: boolean; enter: boolean; shut?: () => void; quit?(): boolean; leaving?: boolean }) {
  const box = useRef<HTMLElement>(null)
  const [full, setFull] = useState(fill)
  const run = useRef<Moving | null>(null)
  const held = useRef<number | null>(null) // where a finger has it, or null when the styles do
  const live = useRef({ full, shut, quit }); live.current = { full, shut, quit }
  const scroller = () => box.current!.querySelector<HTMLElement>(`:scope > ${SCROLLS}`)
  const low = () => small && matchMedia(LOW).matches
  const tall = () => box.current!.offsetHeight - below()
  const rest = (f: boolean) => (f || fill ? 0 : Math.max(0, tall() - peek()))
  const pos = () => run.current?.now().x[0] ?? held.current ?? rest(live.current.full)
  const put = (y: number | null) => { held.current = y; box.current!.style.transform = y === null ? '' : slid(y) }
  const slide = (from: number, to: number, v: number, end: () => void, k?: number) => { run.current?.stop(); put(to); run.current = settle(box.current!, [from], [to], [v], ([y]) => ({ transform: slid(y) }), () => { run.current = null; end() }, k) }
  const go = (up: boolean, v?: number) => {
    const s = scroller(), f = up || fill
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
    const inside = full && !!(e.target as HTMLElement).closest(SCROLLS)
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
    put(y < 0 ? -resist(-y, 4 * rem() * 0.8) : y > end && !live.current.shut ? end + resist(y - end, 80) : y)
  }
  const up = (e: PointerEvent) => {
    const s = g.current; if (!s || e.pointerId !== s.id) return
    g.current = null
    if (!s.moved) { if (s.caught) go(live.current.full); return }
    hush.current = e.timeStamp
    const v = e.type === 'pointercancel' ? 0 : s.pace.speed(e)[1], y = pos(), end = rest(false), close = live.current.shut
    if (v < -350) go(true, v)
    else if (close && !leaving && (v > 350 ? y > end - 8 : y > end + (tall() - end) / 3)) { slide(y, tall(), v, () => {}); close() } // already on its way while the address changes
    else go(v <= 350 && y < end / 2, v)
  }
  // A pull that began on a button isn't a press of that button.
  const click = (e: MouseEvent) => { if (hush.current && e.timeStamp - hush.current < 80) { e.preventDefault(); e.stopPropagation() } hush.current = 0 }
  // The keyboard can reach what's below the edge of the screen, so the sheet opens to show it.
  const focus = (e: FocusEvent) => { const t = e.target as HTMLElement; if (!live.current.full && low() && t.closest(SCROLLS) && t.matches(':focus-visible') && t.getBoundingClientRect().bottom - pos() + rest(false) > innerHeight) go(true) }

  useLayoutEffect(() => {
    const e = box.current!
    // The browser would take a pull down at the top of the text for a scroll. This keeps it ours.
    const touch = (t: TouchEvent) => { const s = g.current; if (!s || !t.cancelable) return; const f = t.touches[0], dy = f.clientY - s.y; if (s.moved || (s.inside && dy > 0 && dy >= Math.abs(f.clientX - s.x))) t.preventDefault() }
    e.addEventListener('touchmove', touch, { passive: false }); e.addEventListener('click', click, true)
    const was = handed; handed = null
    if (enter) {
      if (isStill()) e.animate({ opacity: [0, 1] }, STILL)
      else if (low()) slide(tall(), rest(false), 0, () => put(null))
      else {
        const b = e.getBoundingClientRect(), near = performance.now() - last.at < 1200
        e.style.transformOrigin = near ? `${Math.round(last.x - b.left)}px ${Math.round(last.y - b.top)}px` : '100% 0'
        e.animate({ opacity: [0, 1], transform: [`scale(${SMALL})`, 'none'] }, { duration: OPEN, easing: GLASS })
      }
    }
    else if (was && performance.now() - was.at < 600) {
      if (was.y !== null && low() && !isStill() && Math.abs(was.y - rest(false)) > 1) slide(was.y, rest(false), 0, () => put(null))
      if (e.dataset.wait === 'true') e.style.minHeight = `${was.high}px` // its words are still on their way, so it keeps its size until they're here
      swap(e, was)
    }
    return () => {
      const from = low() ? { y: pos(), v: run.current?.now().v[0] ?? 0 } : null, home = e.parentElement, top = scroller()?.scrollTop ?? 0, far = tall()
      run.current?.stop(); run.current = null
      if (gone.current) return
      if (!live.current.quit?.()) { handed = { y: from && from.y, at: performance.now(), nodes: [...e.querySelectorAll(':scope > .sheet-scroll')], top, high: e.offsetHeight }; return }
      if (!home) return
      // Only a picture of itself by then: the same one, put back under everything for its way out.
      queueMicrotask(() => {
        if (!home.isConnected) return
        e.inert = true; e.setAttribute('aria-hidden', 'true'); e.classList.remove('full'); e.classList.add('leaving'); home.prepend(e)
        const s = e.querySelector(`:scope > ${SCROLLS}`); if (s) s.scrollTop = top
        const bye = () => e.remove()
        if (isStill()) e.animate({ opacity: [1, 0] }, { duration: STILL, fill: 'forwards' }).onfinish = bye
        else if (from) { e.style.transform = slid(far); settle(e, [from.y], [far], [from.v], ([y]) => ({ transform: slid(y) }), bye) }
        else e.animate({ opacity: [1, 0], transform: ['none', `scale(${SMALL})`] }, { duration: SHUT, easing: GLASS, fill: 'forwards' }).onfinish = bye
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
      aside.current = e.animate({ opacity: [o, leaving ? 0 : 1], ...(still ? {} : { transform: leaving ? [now, `scale(${SMALL})`] : [now, 'none'] }) }, { duration: still ? STILL : leaving ? SHUT : OPEN, easing: GLASS, fill: leaving ? 'forwards' : 'none' })
    } else {
      const now = run.current?.now(), y = pos()
      if (leaving) slide(y, tall(), now?.v[0] ?? 0, () => {}, 26)
      else slide(y, rest(live.current.full), now?.v[0] ?? 0, () => put(null))
    }
  }, [leaving])
  /** Something else is on it now. If a pull took it down, it comes back up. */
  const back = () => { if (low() && !gone.current && (run.current || held.current !== null)) slide(pos(), rest(live.current.full), run.current?.now().v[0] ?? 0, () => put(null)) }
  return { box, full, go, back, on: { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onFocusIn: focus } }
}

/** The bar on top. A tap or a key opens the sheet all the way, and again puts it back. */
export const Grip = ({ full, go }: { full: boolean; go(f: boolean): void }) => <button class="grip" onClick={() => go(!full)} aria-expanded={full} aria-label={full ? 'Show Less' : 'Show More'}><i /></button>

/**
 * Something else on the same panel: the next person, a chapter, or the same person down at their town. The glass and the Close button hold
 * still. The old words are gone before the new ones show, so two names are never read at once.
 */
function swap(box: HTMLElement, old: { nodes: Element[]; top: number; high: number }) {
  box.querySelector(':scope > .sheet-was')?.remove()
  const still = isStill(), was = document.createElement('div')
  was.className = 'sheet-was'; was.inert = true; was.setAttribute('aria-hidden', 'true'); was.style.height = `${old.high}px`
  was.append(...old.nodes); box.append(was)
  const s = was.querySelector('.sheet-scroll'); if (s) s.scrollTop = old.top
  was.animate({ opacity: [1, 0] }, { duration: 100, easing: LEAVE, fill: 'forwards' }).onfinish = () => was.remove()
  box.querySelector(':scope > .sheet-scroll')?.animate({ opacity: [0, 1], transform: [still ? 'none' : 'translateY(8px)', 'none'] }, { duration: still ? STILL : 200, delay: still ? 0 : 60, easing: ARRIVE, fill: 'backwards' })
  if (box.dataset.wait !== 'true') edge(box, old.high)
}

/** The panel is as tall as its words. The glass behind them moves to the new height instead of jumping there, and nothing is laid out again on the way. */
export function edge(box: HTMLElement, was: number) {
  const now = box.offsetHeight, how = { duration: OPEN, easing: GLASS }; if (isStill() || Math.abs(now - was) < 3) return
  if (matchMedia(LOW).matches) {
    if (box.matches('.ground-sheet:not(.full)')) return // its top stays where it is, and the rest is below the window
    const off = now - was
    box.animate({ top: [`${off}px`, '0px'] }, { ...how, pseudoElement: '::before' })
    for (const e of box.querySelectorAll(':scope > .sheet-x, :scope > .sheet-bar, :scope > .grip, :scope > .sheet-scroll')) e.animate({ transform: [`translateY(${off}px)`, 'translateY(0)'] }, { ...how, composite: 'add' })
    return
  }
  const most = Math.max(now, was), done = () => { box.style.minHeight = '' }
  box.style.minHeight = `${most}px`
  const a = box.animate({ bottom: [`${most - was}px`, `${most - now}px`] }, { ...how, pseudoElement: '::before' }); a.onfinish = done; a.oncancel = done
  box.querySelector(':scope > .sheet-scroll')?.animate({ clipPath: [`inset(0 0 ${Math.max(0, now - was)}px 0)`, 'inset(0 0 0 0)'] }, how)
}

/** How far down each page was, for coming Back to it. For this visit only. */
const depths = new Map<string, number>()

/**
 * Where a person opens, over whichever view you're in. On a computer it's a panel on the right, as tall as what we know. On a phone it's a
 * sheet over the bottom of the view, and a pull down from its top closes it.
 */
export function Sheet({ id, small, label, onClose, closeText, onInset, children, head, swap: inPlaceOf, leaving = false }: { id: string; swap?: boolean; /** Closed, and on its way out. It's taken away 300 ms after. */ leaving?: boolean; small: boolean; label: string; onClose(): void; closeText: string; onInset(i: Partial<Inset>): void; head: ComponentChildren; children: ComponentChildren }) {
  const [inPlace] = useState(!!inPlaceOf) // taking over from the sheet on the ground, so it's simply there
  const { box, on, back } = usePull({ small, enter: !inPlace, shut: onClose, fill: true, leaving })
  const scroll = () => box.current?.querySelector<HTMLElement>(':scope > .sheet-scroll')
  // Once the name has scrolled off, it stays at the top, smaller.
  const [past, setPast] = useState(false)
  const look = () => { const s = scroll(), h = s?.querySelector<HTMLElement>('h2'); s?.style.setProperty('--moved', `${Math.min(28, Math.max(0, s.scrollTop))}px`) /* its own name fades at the top edge as soon as it's pushed up there */; if (s && h) setPast(h.getBoundingClientRect().bottom < s.getBoundingClientRect().top + 24) }
  // A name that needs a second line is a little smaller, and the page fades out below it.
  const name = useRef<HTMLParagraphElement>(null)
  const fit = () => { const n = name.current; if (!n) return; n.classList.remove('is-long'); n.classList.toggle('is-long', n.offsetHeight > parseFloat(getComputedStyle(n).lineHeight) * 1.5); box.current!.style.setProperty('--name-high', `${n.offsetHeight}px`) }
  // The last person's words, taken just before they're replaced.
  const shown = useRef(id), old = useRef<{ nodes: Element[]; top: number; high: number } | null>(null)
  if (shown.current !== id) { const e = box.current, s = scroll(); if (e && s) { old.current = { nodes: [s], top: s.scrollTop, high: e.offsetHeight }; depths.set(shown.current, s.scrollTop) } shown.current = id }
  useLayoutEffect(() => {
    const o = old.current; old.current = null; if (o) { swap(box.current!, o); back() }
    // Walking on to somebody starts at their name. Going Back finds the page where it was left.
    if (!came.byPress) scroll()!.scrollTop = depths.get(id) ?? 0
    look()
  }, [id])
  // On a phone, a page that would stop just short of the highest it can go is taken all the way, or a thin strip of the sheet under it shows above it.
  const reach = () => { const e = box.current; if (!e) return; e.removeAttribute('data-tall'); const left = parseFloat(getComputedStyle(e).maxHeight) - e.offsetHeight; if (small && matchMedia(LOW).matches && left > 0 && left < 24) e.setAttribute('data-tall', '') }
  useEffect(() => {
    if (leaving) return // the view has the whole screen again from the moment it's closed
    const e = box.current!
    // A sheet over most of the screen leaves nothing to make room in, so the view stays where it is behind it.
    const tell = () => { const low = small && matchMedia(LOW).matches, high = e.offsetHeight - below(); onInset(low ? { right: 0, bottom: high < innerHeight * 0.62 ? Math.round(high) : 0 } : { right: Math.round(innerWidth - e.offsetLeft), bottom: 0 }) }
    // Fitting can change the sheet's own height. Let WebKit finish delivering the current resize first.
    const measure = () => { fit(); reach(); tell() }
    let frame = 0
    const o = new ResizeObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) })
    measure(); o.observe(e); const words = scroll(); if (words) o.observe(words) /* a page held tall doesn't change size when its words get fewer */; addEventListener('resize', tell)
    return () => { cancelAnimationFrame(frame); o.disconnect(); removeEventListener('resize', tell); onInset({ right: 0, bottom: 0 }) }
  }, [small, id, label, leaving])
  return (
    <>
      {small && <div class={`dw-dim sheet-dim${leaving ? ' leaving' : ''}`} onClick={onClose} />}
      <section ref={box} inert={leaving || undefined} class={`sheet fill dw${inPlace ? ' in-place' : ''}${past ? ' is-past' : ''}`} aria-label={label} {...on}>
        <Fragment key={id}><div class="sheet-scroll" tabIndex={-1} onScroll={(e) => { depths.set(id, e.currentTarget.scrollTop); look() }}>{head}{children}</div></Fragment>
        <p ref={name} class="sheet-name dw-part" style={{ '--longest': longest(label) }} aria-hidden="true">{label}</p>
        <i class="sheet-bar" aria-hidden="true" />
        <button class="sheet-x dw-tap" onClick={onClose} aria-label={closeText}><Icon name="close" /></button>
      </section>
    </>
  )
}
