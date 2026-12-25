// The three names are the same three things all the way down, and how close they stand is the story. Each step has its own real names in their places.
// Between two steps those are hidden, and one set over the page slides from the first places to the next, as far as the page has been scrolled.
// A page where a step doesn't fit on the screen (large text, a phone on its side) scrolls like any other, and so does one with less motion: each step is still.

/** The size the sliding names are drawn at. They're only ever made smaller or a little larger from there. */
export const DRAWN = 100
interface Place { x: number; y: number; k: number; here: boolean }

/** Between two steps: the old one's words are gone before the new one's come, so the names cross an empty page. */
const out = (t: number) => 1 - Math.min(1, t / .4), into = (t: number) => Math.max(0, Math.min(1, (t - .55) / .4)), smooth = (t: number) => t * t * (3 - 2 * t)
/** Moves with the first touch, and still lands softly. */
export const eased = (t: number) => t * .45 + smooth(t) * .55
/** Where one name is, and how clear, a share `t` of the way between two steps. One that's off the page for a step waits where it was. */
export function between(a: Place, b: Place, t: number) {
  const e = eased(t), clear = a.here && b.here ? 1 : a.here ? out(t) : b.here ? Math.max(0, Math.min(1, (t - .08) / .35)) : 0
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, k: a.k + (b.k - a.k) * e, clear }
}

/** One push of a wheel or a trackpad is one step. A trackpad goes on sending smaller and smaller ones after the fingers have left, and those aren't a push. */
export function pushes() {
  let last = 0, size = 0, busy = 0
  return (dy: number, now: number, wait: number): -1 | 0 | 1 => {
    const by = Math.abs(dy), quiet = now - last > 160, more = by > size * 1.5 && by > 24, again = by >= size && by >= 60
    last = now; size = by
    if (now < busy || by < 2 || !(quiet || more || again)) return 0
    busy = now + wait; return dy > 0 ? 1 : -1
  }
}

const TAKES = 950
export interface Drift { go(i: number): void; by(n: number): void; jump(i: number): void; stop(): void }
/** Runs the page. `onStep` hears which step it's on, once it's there. */
export function drift(page: HTMLElement, box: HTMLElement, { still, first, onStep }: { still: boolean; /** the step it opens on */ first: number; onStep(i: number): void }): Drift {
  const steps = [...page.querySelectorAll<HTMLElement>('.su-step')], air = [...page.querySelectorAll<HTMLElement>('.su-flyer')]
  const touch = matchMedia('(pointer: coarse)').matches
  let tops: number[] = [], places: Place[][] = [], fits = false, at = first, goal = -1, frame = 0, idle = 0, lit: number[] = [], pairs: HTMLElement[][] = [], held = false, over = false, from = 0, wide = 0, high = 0

  const measure = () => {
    const was = tops, y = box.scrollTop, i = where(y), part = was.length ? (y - was[i]) / Math.max(1, (was[i + 1] ?? was[i] + high) - was[i]) : 0
    rest()
    const zero = box.getBoundingClientRect(), all = steps.map((s) => s.getBoundingClientRect())
    wide = box.clientWidth; high = box.clientHeight
    tops = all.map((r) => r.top - zero.top + box.scrollTop); fits = all.every((r) => r.height <= high + 1.5)
    page.dataset.fits = String(fits); page.dataset.still = String(still || !fits)
    places = []; pairs = steps.map((s) => [...s.querySelectorAll<HTMLElement>('.su-pair .su-round')])
    for (const [n, s] of steps.entries()) places.push(air.map((_, k): Place => {
      const e = s.querySelector<HTMLElement>(`[data-name="${k}"]`), old = places[n - 1]?.[k]
      if (!e) return old ? { ...old, here: false } : { x: 0, y: 0, k: .3, here: false }
      const r = e.getBoundingClientRect(); return { x: r.left - zero.left, y: r.top - all[n].top, k: parseFloat(getComputedStyle(e).fontSize) / DRAWN, here: true }
    }))
    // The page keeps its place when the window changes under it.
    if (was.length && !held) { const now = tops[i] + part * ((tops[i + 1] ?? tops[i] + high) - tops[i]); if (Math.abs(now - box.scrollTop) > 1) box.scrollTop = fits ? tops[Math.max(0, goal >= 0 ? goal : at)] : now }
    if (was.length) draw()
  }
  const where = (y: number) => { let i = 0; while (i < tops.length - 1 && tops[i + 1] <= y + 1) i++; return i }
  const rest = () => { delete page.dataset.flying; for (const i of lit) { steps[i].style.opacity = ''; for (const r of pairs[i] ?? []) r.style.transform = '' } lit = [] }
  const arrive = (i: number) => { if (i !== at) { at = i; onStep(i) } }

  const draw = () => {
    const y = box.scrollTop, i = where(y), next = tops[i + 1], t = next === undefined ? 0 : Math.max(0, (y - tops[i]) / (next - tops[i]))
    if (!fits) return arrive(where(y + high * .4))
    if (t < .003 || t > .997) { rest(); if (goal < 0) arrive(t > .5 ? i + 1 : i); return }
    if (still) return
    if (lit[0] !== i) rest()
    lit = [i, i + 1]; page.dataset.flying = ''
    steps[i].style.opacity = String(out(t)); steps[i + 1].style.opacity = String(into(t))
    for (const [k, e] of air.entries()) { const p = between(places[i][k], places[i + 1][k], t); e.style.opacity = String(p.clear); e.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${p.k})` }
    // Two faces come together as their names do.
    const apart = (1 - smooth(into(t))) * Math.min(wide * .16, 160); for (const [k, r] of pairs[i + 1].entries()) r.style.transform = `translate3d(${k ? apart : -apart}px, 0, 0)`
  }

  const halt = () => { cancelAnimationFrame(frame); frame = 0; goal = -1; delete page.dataset.moving }
  const go = (i: number) => {
    const to = Math.max(0, Math.min(steps.length - 1, i))
    if (still || !fits) { halt(); box.scrollTop = tops[to]; draw(); return }
    if (goal === to || (goal < 0 && to === at && Math.abs(box.scrollTop - tops[to]) < 1)) return
    cancelAnimationFrame(frame); goal = to; page.dataset.moving = ''
    const start = box.scrollTop, began = performance.now(), takes = Math.abs(tops[to] - start) < high * .5 ? TAKES * .6 : TAKES
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - began) / takes)); box.scrollTop = start + (tops[to] - start) * (.5 * smooth(p) + .5 * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(tick); else { halt(); draw() }
    }
    frame = requestAnimationFrame(tick)
  }
  const jump = (i: number) => { halt(); box.scrollTop = tops[i]; at = i; draw() }
  const by = (n: number) => go((goal >= 0 ? goal : Math.max(0, at)) + n)

  // A drag of the scroll bar can stop between two steps. It goes on the way it was going.
  const settle = () => {
    if (!fits || goal >= 0 || held) return
    const y = box.scrollTop, i = where(y), next = tops[i + 1]; if (next === undefined) return
    const t = (y - tops[i]) / (next - tops[i]); if (t < .003 || t > .997) return
    go(y > from ? (t > .1 ? i + 1 : i) : t < .9 ? i : i + 1)
  }
  const onScroll = () => { draw(); clearTimeout(idle); if (!touch) idle = window.setTimeout(() => { settle(); from = box.scrollTop }, 170) }
  const push = pushes()
  const onWheel = (e: WheelEvent) => {
    if (!fits || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault(); const n = push(e.deltaMode ? e.deltaY * 40 : e.deltaY, performance.now(), still ? 350 : TAKES * .8); if (n) by(n)
  }
  const down = () => { held = true; if (goal >= 0) halt() }, up = () => { held = false }
  // Tab goes to the step that has what's next.
  const onFocus = (e: FocusEvent) => { const i = steps.findIndex((s) => s.contains(e.target as Node)); if (i >= 0 && fits && i !== (goal >= 0 ? goal : at)) go(i) }

  const size = new ResizeObserver(() => measure()); size.observe(box); for (const s of steps) size.observe(s)
  box.addEventListener('scroll', onScroll, { passive: true }); box.addEventListener('wheel', onWheel, { passive: false })
  box.addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up); addEventListener('touchcancel', up); page.addEventListener('focusin', onFocus)
  measure(); box.scrollTop = tops[first]; draw()
  // A name is another width once its own letters have come.
  document.fonts?.ready.then(() => { if (!over) measure() })
  return { go, by, jump, stop() {
    over = true; halt(); clearTimeout(idle); size.disconnect(); rest(); box.removeEventListener('scroll', onScroll); box.removeEventListener('wheel', onWheel)
    box.removeEventListener('touchstart', down); removeEventListener('touchend', up); removeEventListener('touchcancel', up); page.removeEventListener('focusin', onFocus)
  } }
}
