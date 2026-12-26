import { comes, travel, type Spot, type Trip } from './towns.ts'
// The three names are the same three things all the way down, and how close they stand is the story. Each step has its own real names in their places.
// Between two steps those are hidden, and one set over the page slides from the first places to the next, as far as the page has been scrolled.
// Nothing here ever moves a step against the scroll to hold it still. An iPhone scrolls first and tells the page after, so that came a frame late every time, and the page shook. The browser holds the steps itself (`su-pin`).
// A page where a step doesn't fit on the screen (large text, a phone on its side) scrolls like any other, and so does one with less motion: each step is still.

/** The size the sliding names are drawn at. They're only ever made smaller or a little larger from there. */
export const DRAWN = 100
interface Place { x: number; y: number; k: number; here: boolean }

/** Between two steps: the old one's words are gone before the new one's come, so the names cross an empty page. */
const out = (t: number, by = .22) => 1 - Math.min(1, t / by), into = (t: number, from = .5) => Math.max(0, Math.min(1, (t - from) / .4)), late = (t: number) => Math.max(0, Math.min(1, (t - .78) / .22)), smooth = (t: number) => t * t * (3 - 2 * t)
/** Moves with the first touch, and still lands softly. */
export const eased = (t: number) => t * .45 + smooth(t) * .55
/** Where one name is, and how clear, a share `t` of the way between two steps. One that's off the page for a step waits where it was, and comes back only once what that step said is all gone. */
export function between(a: Place, b: Place, t: number) {
  const e = eased(a.here ? t : Math.max(0, (t - .3) / .7)), clear = a.here && b.here ? 1 : a.here ? out(t) : b.here ? Math.max(0, Math.min(1, (t - .26) / .18)) : 0
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, k: a.k + (b.k - a.k) * e, clear }
}

interface Box { x: number; y: number; wide: number; tall: number; /** where it's going */ end: number }
/** Names that would touch on the way go around each other: as two of them start to share a column, one goes down a little and the other up, until they clear. Side by side, the one that ends lower goes under. */
export function apart(all: Box[]) {
  const by = all.map(() => 0)
  for (let a = 0; a < all.length; a++) for (let b = a + 1; b < all.length; b++) {
    const p = all[a], q = all[b], share = Math.min(p.x + p.wide, q.x + q.wide) - Math.max(p.x, q.x) + 24; if (share <= 0) continue
    const down = q.y - p.y, level = Math.abs(down) < Math.min(p.tall, q.tall) * .3 && Math.abs(q.end - p.end) > 2, [up, low] = (level ? q.end > p.end : down >= 0) ? [a, b] : [b, a], short = all[up].tall * .86 - (all[low].y - all[up].y)
    if (short > 0) { const push = short * smooth(Math.min(1, share / 30)) / 2; by[up] -= push; by[low] += push }
  }
  return by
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

const TAKES = 950, /** How long a step is there whole before a press made on the way to it goes on */ SEEN = 300
export interface Drift { go(i: number): void; by(n: number): void; /** On or back through the words: further down a step that's taller than the screen, and to the next one only from its end */ read(n: number): void; jump(i: number): void; /** Somebody pressed something on a step that's still on its way: it's there at once */ land(i: number): void; /** Something else was pressed: the step that's on its way is there at once */ finish(): void; stop(): void }
/** Runs the page. `onStep` hears which step it's on, once it's there. */
export function drift(page: HTMLElement, box: HTMLElement, { still, first, shut, onStep }: { still: boolean; /** the step it opens on */ first: number; /** Somebody's page has just closed, and the keyboard is on its way back to what opened it */ shut(): boolean; onStep(i: number): void }): Drift {
  const steps = [...page.querySelectorAll<HTMLElement>('.su-step')], rooms = steps.map((s) => s.closest<HTMLElement>('.su-room')!), pins = steps.map((s) => s.closest<HTMLElement>('.su-pin')!), air = [...page.querySelectorAll<HTMLElement>('.su-flyer:not(.is-town)')], towns = [...page.querySelectorAll<HTMLElement>('.su-flyer.is-town')]
  const touch = matchMedia('(pointer: coarse)').matches
  let tops: number[] = [], over: number[] = [], places: Place[][] = [], fits = false, moves = false, at = first, goal = -1, frame = 0, idle = 0, lit: number[] = [], pairs: HTMLElement[][] = [], widths: number[] = [], trips: Map<HTMLElement, Trip>[] = [], calm: boolean[] = [], touched = false, gone = false, from = 0, wide = 0, high = 0, long = 0, part = 0, tab = 0, more = 0, beat = 0, way = 0, seen = 0

  const measure = () => {
    const was = tops, y = box.scrollTop, size = [wide, high].join()
    rest(); delete page.dataset.fits; delete page.dataset.still; delete page.dataset.moves
    wide = box.clientWidth; high = box.clientHeight
    // On a short screen everything gives up a little, the same on every step, before any step is let run past it.
    // The words are one size all the way down, and each step's names and pictures are as large as its own room lets them be.
    const fit = (s: HTMLElement, least: number) => { for (let n = 1; ; n -= .06) { if (n < 1) s.style.setProperty('--n', n.toFixed(2)); else s.style.removeProperty('--n'); if (s.getBoundingClientRect().height <= high + 1.5) return true; if (n <= least) return false } }
    for (const [tight, least] of [['', .82], ['1', .76], ['2', .64]] as const) { if (tight) page.dataset.tight = tight; else delete page.dataset.tight; let ok = true; for (const s of steps) if (!fit(s, least)) ok = false; if (ok) break }
    let all = rooms.map((s) => s.getBoundingClientRect())
    const zero = box.getBoundingClientRect()
    tops = all.map((r) => r.top - zero.top + box.scrollTop); over = all.map((r) => (r.height > high + 1.5 ? r.height - high : 0)); fits = !over.some(Boolean)
    // A thumb goes down a step that's a little taller like any page, and the names leave from its end.
    moves = fits || (touch && wide < high && over.every((x) => x < high * .4)); if (!moves) { page.dataset.fits = page.dataset.moves = 'false'; delete page.dataset.tight; for (const s of steps) s.style.removeProperty('--n'); all = rooms.map((s) => s.getBoundingClientRect()); tops = all.map((r) => r.top - zero.top + box.scrollTop); over = all.map((r) => (r.height > high + 1.5 ? r.height - high : 0)) }
    page.dataset.fits = String(fits); page.dataset.moves = String(moves); page.dataset.still = String(still || !moves); for (const [n, r] of rooms.entries()) r.style.setProperty('--over', `${over[n]}px`)
    widths = air.map((e) => e.offsetWidth); places = []; pairs = steps.map((s) => [...s.querySelectorAll<HTMLElement>('.su-pair .su-round')])
    for (const [n, s] of steps.entries()) places.push(air.map((_, k): Place => {
      const e = s.querySelector<HTMLElement>(`[data-name="${k}"]`), old = places[n - 1]?.[k]
      if (!e) return old ? { ...old, here: false } : { x: 0, y: 0, k: .3, here: false }
      const r = e.getBoundingClientRect(); return { x: r.left - zero.left, y: r.top - s.getBoundingClientRect().top, k: parseFloat(getComputedStyle(e).fontSize) / DRAWN, here: true }
    }))
    // A name that comes back to an edge after a step away comes back where it will wait, and one that comes back to somebody's side goes there from where it was.
    for (const [n, s] of steps.entries()) for (const k of air.keys()) if (n && !places[n - 1][k].here && places[n][k].here && s.querySelector(`.su-wait [data-name="${k}"]`)) places[n - 1][k] = { ...places[n][k], here: false }
    // The first time the names come, each comes clear where it stands.
    for (const k of air.keys()) { const n = places.findIndex((p) => p[k].here); for (let j = 0; j < n; j++) places[j][k] = { ...places[n][k], here: false } }
    trips = steps.map((s, i) => (steps[i + 1] ? journeys(s, steps[i + 1], i, zero.left) : new Map()))
    // Where no name has anywhere to go, nothing has to cross an empty page, so there isn't one: the next step's words come as the last one's go.
    calm = steps.map((s, i) => !!steps[i + 1] && !s.matches('.is-places') && air.every((_, k) => { const a = places[i][k], b = places[i + 1][k]; return !a.here || !b.here || Math.hypot(b.x - a.x, b.y - a.y + over[i]) < 24 }))
    long = page.offsetHeight
    // The page keeps its step, and how far down it was, when the window or the text changes size under it. Where it's scrolled to by now can't say which step that was.
    const turned = size !== [wide, high].join()
    if (was.length && (turned || !touched)) {
      const k = goal >= 0 ? goal : at, tall = rooms[k].offsetHeight, end = tops[k + 1] ?? Infinity
      const down = goal >= 0 ? 0 : part
      const now = !turned && tops.every((x, n) => Math.abs(x - was[n]) <= 1) ? y : moves ? tops[k] + Math.min(over[k], Math.max(0, down) * tall) : down < 0 ? tops[k] + down * high : Math.max(tops[k], Math.min(tops[k] + down * tall, end - high * .4 - 2))
      if (Math.abs(now - box.scrollTop) > 1) box.scrollTop = now
    }
    alone(at); if (was.length) draw()
  }
  const spot = (e: HTMLElement, top: number, left: number): Spot => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), z = parseFloat(c.fontSize); return { x: r.left - left, y: r.top - top + (r.height - z) / 2, k: z / DRAWN, wide: r.width, color: (c.color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) } }
  /** What each place does between this step and the next. One that isn't here fades with its own step. */
  const journeys = (a: HTMLElement, b: HTMLElement, i: number, left: number) => {
    const out = new Map<HTMLElement, Trip>(), on = (s: HTMLElement, t: string) => [...s.querySelectorAll<HTMLElement>('[data-place]')].find((e) => e.dataset.place === t), here = (s: HTMLElement, e: HTMLElement) => spot(e, s.getBoundingClientRect().top + (s === a ? over[i] : 0), left)
    if (!a.matches('.is-places')) return out
    const big = [...b.querySelectorAll<HTMLElement>('.su-town [data-place]')]
    for (const e of towns) {
      const t = e.dataset.town!, p = on(a, t), q = on(b, t), k = big.indexOf(q!), n = Number(e.dataset.to) - 1, line = b.querySelector<HTMLElement>(`[data-where="${n}"]`), name = b.querySelector<HTMLElement>(`[data-name="${n}"]`)
      if (p && line && name) {
        const to = here(b, line), at = here(b, name), z = at.k * .8, wide = e.offsetWidth, right = at.x + at.wide / 2 > innerWidth / 2 ? 1 : 0, end = { ...to, wide: wide * to.k, x: to.x + right * (to.wide - wide * to.k) }
        out.set(e, { from: here(a, p), to: end, by: { ...at, k: z, wide: wide * z, x: at.x + right * (at.wide - wide * z), y: at.y + DRAWN * at.k * .16 }, at: n === 1 ? [.2, .55] : p.closest('.su-town') ? [.16, .38] : [.1, .42], swing: n === 1 && high < 480 ? innerWidth * .28 : 0, rises: n === 1 && innerWidth <= 760 && high >= 480 })
      } else if (p && q && !(a.matches('.is-apart') && k < 0)) out.set(e, { from: here(a, p), to: here(b, q), at: [.12, k < 0 ? .84 : big.length > 2 ? .46 : .68] })
      else if (!p && q && k > 0) out.set(e, comes(here(b, big[k - 1]), here(b, q), k, big.length - 1, b.matches('.is-ground')))
    }
    return out
  }
  const where = (y: number) => { let i = 0; while (i < tops.length - 1 && tops[i + 1] <= y + 1) i++; return i }
  const rest = () => { delete page.dataset.flying; for (const i of lit) { steps[i].style.opacity = ''; steps[i].style.removeProperty('--late'); for (const r of pairs[i] ?? []) r.style.transform = ''; for (const e of steps[i].querySelectorAll<HTMLElement>('[data-gone]')) delete e.dataset.gone } lit = [] }
  // The step that's showing holds still (`su-pin`) and only fades. The others are clear and in their own rooms, so whatever looks for something on one (a screen reader, say) scrolls all the way to it.
  const alone = (shown: number) => { for (const [i, p] of pins.entries()) { if (page.dataset.still === 'false' && i !== shown) p.dataset.away = ''; else delete p.dataset.away } }
  const arrive = (i: number) => {
    const y = box.scrollTop - tops[i]; part = y / (y < 0 ? high : rooms[i].offsetHeight || 1); if (i === at) return
    at = i; onStep(i)
    // A keyboard that's on a step's title goes along with the story. Left behind, it would be given back to that title when somebody's page closes, and take the story back with it.
    const on = document.activeElement; if (on?.matches('h1, h2') && page.contains(on) && !steps[i].contains(on)) steps[i].querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true })
  }
  /** The page has changed size since it was measured, so where it's scrolled to means nothing until it has been again. */
  const stale = () => box.clientWidth !== wide || box.clientHeight !== high || page.offsetHeight !== long

  const draw = () => {
    const y = box.scrollTop, i = where(y), next = tops[i + 1], start = tops[i] + over[i], t = next === undefined ? 0 : Math.max(0, (y - start) / (next - start))
    if (!moves) return arrive(where(y + high * .4))
    if (t < .003 || t > .997) { rest(); alone(t > .5 ? i + 1 : i); if (goal < 0) arrive(t > .5 ? i + 1 : i); return }
    if (still) return
    if (lit[0] !== i) { rest(); const go = trips[i]; for (const e of towns) { if (!go.has(e)) e.style.opacity = '0'; else for (const s of [steps[i], steps[i + 1]]) for (const x of s.querySelectorAll<HTMLElement>('[data-place]')) if (x.dataset.place === e.dataset.town) x.dataset.gone = '' } }
    lit = [i, i + 1]; alone(t < .42 ? i : i + 1); page.dataset.flying = ''
    const goes = calm[i] ? out(t, .42) : out(t), here = calm[i] ? into(t, .42) : into(t)
    steps[i].style.opacity = String(goes); steps[i + 1].style.opacity = String(here); steps[i + 1].style.setProperty('--late', String(calm[i] ? 1 : late(t)))
    const all = air.map((_, k) => { const b = places[i + 1][k], was = places[i][k], a = calm[i] && !was.here ? { ...b, here: false } : { ...was, y: was.y - over[i] }; return between(a, a.here && !b.here ? { ...(calm[i] ? a : b), y: a.y, here: false } : b, t) }), by = apart(all.map((p, k) => ({ x: p.x, y: p.y, wide: widths[k] * p.k, tall: DRAWN * p.k, end: places[i + 1][k].y })))
    for (const [k, e] of air.entries()) { const p = all[k]; e.style.opacity = String(first3(i) ? smooth(Math.max(0, Math.min(1, (t - .68) / .14))) : !calm[i] || p.clear === 1 ? p.clear : places[i][k].here ? goes : places[i + 1][k].here ? here : 0); e.style.transform = `translate3d(${p.x}px, ${p.y + by[k]}px, 0) scale(${p.k})` }
    for (const [e, trip] of trips[i]) { const p = travel(trip, t, wide); e.style.opacity = String(p.clear); e.style.color = `rgb(${p.color.map(Math.round).join(' ')})`; e.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) scale(${p.k})` }
    // Two faces come together as their names do.
    const spread = (1 - smooth(here)) * Math.min(wide * .16, 160); for (const [k, r] of pairs[i + 1].entries()) r.style.transform = `translate3d(${k ? spread : -spread}px, 0, 0)`
  }

  /** The places give way to the three names here, and there's more to see, so it takes longer. */
  const first3 = (i: number) => !!steps[i]?.matches('.is-places') && !!steps[i + 1]?.matches('.is-open')
  /** A step still to go, asked for during a slide */
  const forget = () => { more = 0; clearTimeout(beat) }
  const halt = () => { forget(); cancelAnimationFrame(frame); frame = 0; goal = -1; delete page.dataset.moving }
  const go = (i: number) => {
    forget()
    const to = Math.max(0, Math.min(steps.length - 1, i))
    if (still || !fits) { halt(); box.scrollTop = tops[to]; draw(); return }
    if (goal === to || (goal < 0 && to === at && Math.abs(box.scrollTop - tops[to]) < 1)) return
    cancelAnimationFrame(frame); goal = to; page.dataset.moving = ''
    const start = box.scrollTop, began = performance.now(), takes = Math.abs(tops[to] - start) < high * .5 ? TAKES * .6 : first3(Math.min(at, to)) && Math.abs(at - to) === 1 ? TAKES * 1.9 : TAKES
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - began) / takes)); box.scrollTop = start + (tops[to] - start) * (.5 * smooth(p) + .5 * (1 - (1 - p) ** 3))
      if (p < 1) frame = requestAnimationFrame(tick); else { const n = more; halt(); draw(); if (n) beat = window.setTimeout(() => go(at + n), SEEN) }
    }
    frame = requestAnimationFrame(tick)
  }
  const jump = (i: number) => { halt(); box.scrollTop = tops[i]; arrive(i); draw() }
  const land = (i: number) => { forget(); const y = box.scrollTop; if (moves && (goal >= 0 || i !== at || y < tops[i] - 1 || y > tops[i] + over[i] + 1)) jump(i) }
  // A thumb's own flick has no step it's going to, so it's the one that way.
  const going = () => { if (goal >= 0) return goal; const y = box.scrollTop, i = where(y), next = tops[i + 1]; if (next === undefined) return i; const start = tops[i] + over[i], t = (y - start) / (next - start); return t < .003 ? i : t > .997 || way > 0 ? i + 1 : i }
  const finish = () => { if (stale()) forget(); else land(going()) }
  // A press during a slide counts once, and waits for its step to be seen first. One that turns back goes at once, since that step was just here.
  const by = (n: number) => { if (goal < 0) go(Math.max(0, at) + n); else if (goal + n === at) go(at); else more = n }

  // About half of what the bars leave clear at a time, so no line is ever passed over.
  const read = (n: number) => {
    if (fits) return by(n)
    const y = box.scrollTop, i = where(y), top = tops[i], end = top + over[i], c = getComputedStyle(steps[i]), some = Math.max(56, Math.min(high * .4, (high - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom)) * .55))
    if (n > 0) { if (y < end - 2) box.scrollTop = Math.min(end, y + some); else if (i < tops.length - 1) box.scrollTop = tops[i + 1] }
    else if (y > top + 2) box.scrollTop = Math.max(top, y - some); else if (i) box.scrollTop = tops[i - 1] + over[i - 1]
  }

  // A drag of the scroll bar can stop between two steps. It goes on the way it was going.
  const settle = () => {
    if (stale() || !fits || goal >= 0 || touched) return
    const y = box.scrollTop, i = where(y), next = tops[i + 1]; if (next === undefined) return
    const t = (y - tops[i]) / (next - tops[i]); if (t < .003 || t > .997) return
    go(y > from ? (t > .1 ? i + 1 : i) : t < .9 ? i : i + 1)
  }
  const onScroll = () => { if (stale()) return; const y = box.scrollTop; if (y !== seen) way = y > seen ? 1 : -1; seen = y; draw(); clearTimeout(idle); if (!touch) idle = window.setTimeout(() => { settle(); from = box.scrollTop }, 170) }
  const push = pushes()
  const onWheel = (e: WheelEvent) => {
    if (!fits || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault(); const n = push(e.deltaMode ? e.deltaY * 40 : e.deltaY, performance.now(), still ? 350 : TAKES * .8); if (n) by(n)
  }
  const down = (e: TouchEvent) => { touched = true; if ((e.target as Element | null)?.closest?.('.su-ways')) return; if (goal >= 0) halt(); else forget() }, up = () => { touched = false }
  // Tab goes to the step that has what's next. When it comes in from the rest of the page, that's the step on the screen, and not the first one or the last.
  const onKey = (e: KeyboardEvent) => { tab = e.type === 'keydown' && e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : 0 }, onPress = () => { tab = 0 }
  // The browser goes to what Tab landed on first, so the page is put back before anybody sees it.
  const hold = (i: number) => { if (!fits || goal >= 0) return; goal = i; requestAnimationFrame(() => { if (gone || goal !== i || frame) return; goal = -1; box.scrollTop = tops[i]; draw() }) }
  const onFocus = (e: FocusEvent) => {
    const now = goal >= 0 ? goal : at, i = steps.findIndex((s) => s.contains(e.target as Node)); if (i < 0 || i === now) return
    // The story can go on beside somebody's page. The name that opened it may be a step back by then, and the keyboard stays with the story.
    if (!tab && shut()) return steps[now].querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true })
    if (tab && !steps.some((s) => s.contains(e.relatedTarget as Node | null))) { const all = [...steps[now].querySelectorAll<HTMLElement>('a[href], button')].filter((x) => x.checkVisibility({ visibilityProperty: true })); (all.at(tab > 0 ? 0 : -1) ?? steps[now].querySelector<HTMLElement>('h2'))?.focus({ preventScroll: fits }); hold(now) }
    else if (fits) go(i)
  }

  const size = new ResizeObserver(() => requestAnimationFrame(() => { if (!gone) measure() })); size.observe(box); for (const s of steps) size.observe(s, { box: 'border-box' }) // the room they leave the bar counts too
  box.addEventListener('scroll', onScroll, { passive: true }); box.addEventListener('wheel', onWheel, { passive: false })
  box.addEventListener('touchstart', down, { passive: true }); addEventListener('touchend', up); addEventListener('touchcancel', up); page.addEventListener('focusin', onFocus)
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true); addEventListener('pointerdown', onPress, true)
  measure(); box.scrollTop = tops[first]; draw()
  // A name is another width once its own letters have come. Not in this same moment: the frame has just put a new page at its top, and that isn't the step it opens at.
  document.fonts?.ready.then(() => requestAnimationFrame(() => { if (!gone) measure() }))
  return { go, by, read, jump, land, finish, stop() {
    gone = true; halt(); clearTimeout(idle); size.disconnect(); rest(); box.removeEventListener('scroll', onScroll); box.removeEventListener('wheel', onWheel)
    box.removeEventListener('touchstart', down); removeEventListener('touchend', up); removeEventListener('touchcancel', up); page.removeEventListener('focusin', onFocus)
    removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true); removeEventListener('pointerdown', onPress, true)
  } }
}
