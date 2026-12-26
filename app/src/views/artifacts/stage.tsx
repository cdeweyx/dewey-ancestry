import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { altFor } from '../../ui/bits.tsx'
import { ARRIVE, CALM, Pace, resist, settle, STILL, type Moving } from '../../motion.ts'
import { useBack } from '../../ui/back.ts'
import { Lost, useAgain } from './again.tsx'
import { EDGE, LIFT } from './look.ts'
import { partOf, type Page, type Row } from './made.ts'
import type { Piece } from './pieces.ts'
import { sharpest } from './wall.tsx'

/** A place on the screen, in pixels. */
export interface Box { x: number; y: number; w: number; h: number; /** the part of it that shows, when something cuts it off */ cut?: { x: number; y: number; w: number; h: number } }
/** What's asked of the stage from outside. */
export interface StageHandle {
  /** Where the picture is now, wherever it is on its way */
  where(): Box
  /** Where all of it will be once it's still, measured now. It's right on the first draw too, before the frame has told its size. */
  rest(): Box
  /** Starts at that place and settles where it belongs. With no place, it fades in. */
  comeFrom(at: Box | null): void
  goTo(at: Box, end: () => void): void
  arrive(dir: number, at: number | null): void
  /** Ends whatever is moving, and shows it where it belongs. */
  stop(): void
  look(part: [number, number, number, number]): void
  closer(by: number): void
  /** Back to the whole picture. False when it's there already. */
  out(): boolean
  /** Moves along a picture that's close up. False when it's at that edge already, and null when all of it shows. */
  pan(x: number, y: number): boolean | null
}
/** All of it, this far to the side. */
const aside = ([l, t, w, L, ...rest]: number[], d: number) => [l + d, t, w, L + d, ...rest]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const GAP = 40, OPEN = 13.7, CLOSE = 18 // the shared system's springs: .46 to open, .35 to close

interface Props {
  handle: { current: StageHandle | null }; x: Piece; row: Row | null
  /** The page it was cut from, and the gold on that page */
  page: Page | null; gold: Row[]; ledger: boolean
  /** Showing all of the page */
  whole: boolean
  base: string | null; small: boolean; still: boolean
  /** the ones before and after */
  beside: (Piece | undefined)[]
  onSwipe(dir: number, at: number): boolean; onEmpty(): void
}
/**
 * Where one picture is looked at, through a window with a white edge. A photo fills its window. A record's window looks onto the part of
 * its page around the family's lines. Everything on it is seven numbers: the left, top and width of what's looked at, then the window's
 * left, top, width and height. So it can grow out of the wall, be swiped away, come closer, or open until the whole page shows, and be
 * caught anywhere on the way.
 */
export function Stage({ handle, x, row, page, gold, ledger, whole, base, small, still, beside, onSwipe, onEmpty }: Props) {
  const box = useRef<HTMLDivElement>(null), held = useRef<HTMLDivElement>(null), win = useRef<HTMLDivElement>(null), cut = useRef<HTMLDivElement>(null), sides = useRef<HTMLDivElement>(null), old = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 }), [near, setNear] = useState(false), [swiping, setSwiping] = useState(false)
  useLayoutEffect(() => { const look = () => { const e = box.current!; setSize((s) => (s.w === e.clientWidth && s.h === e.clientHeight ? s : { w: e.clientWidth, h: e.clientHeight })) }, o = new ResizeObserver(look); look(); o.observe(box.current!); return () => { o.disconnect() } }, [])
  const [noPage, setNoPage] = useState<Page | null>(null), [there, setThere] = useState<Page | null>(null)
  useBack(!!noPage, () => setNoPage(null))
  const dense = Math.min(2, Math.max(1, devicePixelRatio))
  const room = () => ({ w: Math.max(1, (box.current?.clientWidth || size.w) - 2 * EDGE), h: Math.max(1, (box.current?.clientHeight || size.h) - 2 * EDGE) })
  // What's on the stage: the whole page, a part of the page, or the picture by itself.
  const part = page && page !== noPage && !whole && !small ? partOf(page, gold, room().w, room().h, ledger, LIFT) : null, sheet = page && page !== noPage && (whole || part) ? page : null
  const shape = sheet ? sheet.width / sheet.height : x.shape
  /** The picture's own place on the page. When it was pieced together it has none, so it starts from around the family's lines. */
  const spot = ((): Page['at'] => {
    if (!sheet) return null
    if (sheet.at) return sheet.at
    const g = gold[0] ?? sheet.lines[0]; if (!g) return null
    const h = (g[2] * shape) / x.shape; return [g[0], g[1] + g[3] / 2 - h / 2, g[2], h]
  })()
  /** How wide it is when all of it fits: never past its own pixels. */
  const fitOf = (s: number, cap: number) => { const { w, h } = room(); return Math.min(w, h * s, cap) }
  const cap = sheet ? sheet.width / dense : small ? x.cap : (x.pic.max ?? x.pic.width), fit = part ? part.wide / part.at[2] : fitOf(shape, cap)
  const most = sheet ? Math.max(fit, Math.min(sheet.width, sheet.sizes[sheet.sizes.length - 1].w)) : Math.max(fit, x.pic.max ?? x.pic.width)
  const cur = useRef([0, 0, 1, 0, 0, 1, 1]), move = useRef<Moving[]>([]), going = useRef(false)
  /** The window on something that sits here: all of it, as far as the frame goes. On a phone nothing cuts it off. */
  const through = ([l, t, w]: number[]): number[] => {
    if (small) return [l, t, w, l, t, w, w / shape]
    const { w: W, h: H } = room(), L = Math.max(l, EDGE), T = Math.max(t, EDGE)
    return [l, t, w, L, T, Math.max(1, Math.min(l + w, EDGE + W) - L), Math.max(1, Math.min(t + w / shape, EDGE + H) - T)]
  }
  const home = (): number[] => {
    const W = box.current?.clientWidth || size.w
    if (!part) return [(W - fit) / 2, EDGE, fit, (W - fit) / 2, EDGE, fit, fit / shape]
    const L = (W - part.wide) / 2, [px, py, , ph] = part.at
    return [L - px * fit, EDGE - py * (fit / shape), fit, L, EDGE, part.wide, ph * (fit / shape)]
  }
  /** Close up, it can't be moved past its own edges. */
  const hold = ([l, t, w]: number[]): number[] => {
    const { w: W, h: H } = room(), w1 = clamp(w, fit, most), h1 = w1 / shape
    return through([w1 <= W ? EDGE + (W - w1) / 2 : clamp(l, EDGE + W - w1, EDGE), h1 <= H ? EDGE : clamp(t, EDGE + H - h1, EDGE), w1])
  }
  const inside = ([l, t, w, L, T]: number[]) => ({ transform: `translate(${l - L}px,${t - T}px) scale(${w / fit})` })
  const around = ([, , , L, T, W, H]: number[]) => ({ left: `${L}px`, top: `${T}px`, width: `${W}px`, height: `${H}px` })
  const put = (n: number[]) => { cur.current = n; if (held.current) held.current.style.transform = inside(n).transform; if (win.current) Object.assign(win.current.style, around(n)) }
  const now = () => move.current[0]?.now().x ?? cur.current
  const halt = () => { const [a, b] = move.current; if (a) { move.current = []; b.stop(); put(a.stop().x) } return cur.current }
  const run = (to: number[], k = OPEN, speed: number[] = [], end?: () => void) => {
    const a = halt(); put(to); setNear(to[2] > fit * 1.05); going.current = !!end
    if (still) { end?.(); return }
    move.current = [settle(held.current!, a, to, speed, inside, () => { move.current = []; end?.() }, k), settle(win.current!, a, to, speed, around, undefined, k)]
  }
  const zoomTo = (w: number, cx?: number, cy?: number) => { const W = box.current!.clientWidth, H = box.current!.clientHeight, a = now(), px = cx ?? W / 2, py = cy ?? H / 2, w1 = clamp(w, fit, most), k = w1 / a[2]; run(w1 <= fit * 1.001 ? home() : hold([px - (px - a[0]) * k, py - (py - a[1]) * k, w1])) }

  // The picture's own place in what's on the stage: all of it, or its lines on the page.
  const picIn = ([l, t, w]: number[]): number[] => (spot ? [l + spot[0] * w, t + spot[1] * (w / shape), spot[2] * w] : [l, t, w])
  const holding = (b: Box): number[] => { const r = box.current!.getBoundingClientRect(), l = b.x - r.left, t = b.y - r.top, w = spot ? b.w / spot[2] : b.w, c = b.cut ?? b; return [spot ? l - spot[0] * w : l, spot ? t - spot[1] * (w / shape) : t, w, c.x - r.left, c.y - r.top, c.w, c.h] }
  /** The cut itself lies on its page while it leaves the wall and goes back, so the ink never changes on the way. */
  const lay = (on: boolean) => { const e = cut.current; if (e) e.animate({ opacity: on ? [0, 1] : [1, 0] }, { duration: still ? STILL : CALM, easing: ARRIVE, fill: 'forwards' }) }

  handle.current = {
    where: () => { const r = box.current!.getBoundingClientRect(), [l, t, w] = picIn(now()); return { x: r.left + l, y: r.top + t, w, h: w / x.shape } },
    rest: () => { const e = box.current!, r = e.getBoundingClientRect(), w = fitOf(shape, cap); return { x: r.left + (e.clientWidth - w) / 2, y: r.top + EDGE, w, h: w / shape } },
    comeFrom: (b) => {
      if (same.current) return
      halt()
      if (!b) { put(home()); win.current!.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE }); return }
      put(holding(b)); run(home())
    },
    goTo: (b, end) => { if (sheet && there === sheet) lay(true); run(holding(b), CLOSE, [], end) },
    arrive: (dir, carried) => {
      const w = box.current!.clientWidth, h = home(); halt()
      if (carried === null) { put(h); win.current!.animate({ opacity: [0, 1], transform: [`translateX(${dir * 28}px)`, 'none'] }, { duration: CALM, easing: ARRIVE }); return }
      put(aside(h, carried + dir * (w + GAP))); run(h, OPEN)
    },
    stop: () => { halt(); going.current = false; put(home()); setNear(false) },
    look: ([px, py, pw, ph]) => { const { w: W, h: H } = room(), w = clamp(Math.min((W * 0.9) / pw, ((H * 0.8) / ph) * shape), fit, most); run(hold([EDGE + W / 2 - (px + pw / 2) * w, EDGE + H / 2 - (py + ph / 2) * (w / shape), w])) },
    closer: (by) => zoomTo(now()[2] * by),
    out: () => { if (cur.current[2] <= fit * 1.05) return false; run(home()); return true },
    pan: (dx, dy) => { const [l, t, w] = cur.current; if (w <= fit * 1.05) return null; const to = hold([l - dx * 120, t - dy * 120, w]); if (Math.hypot(to[0] - l, to[1] - t) < 1) return false; run(to); return true },
  }

  // A new picture, a new window, or a page: everything starts again from how it fits. From a part of a page to all of it, it goes on from where it is.
  const last = useRef<{ x: Piece; sheet: Page | null; whole: boolean } | null>(null), same = useRef(false)
  useLayoutEffect(() => {
    const was = last.current; last.current = { x, sheet, whole }
    same.current = !!was && was.x === x && !!sheet && was.sheet === sheet && was.whole !== whole
    if (same.current) run(home()); else if (!move.current.length) { put(home()); setNear(false) }
    // It sets off before the frame has been measured, so it's told again where it's going. On its way back to the wall it's left alone.
    else if (!going.current) run(home())
  }, [x, sheet, whole, size.w, size.h, fit])
  useEffect(() => () => { move.current.forEach((m) => m.stop()) }, [])

  // Close up it needs a bigger copy, which takes its place once it's ready to draw.
  const usual = sheet ? null : sharpest(x.pic, fit), [sharp, setSharp] = useState<string | null>(null)
  const url = (s: string) => (sheet ? `${base}${s}` : s)
  const pageSrc = useMemo(() => sheet && url((sheet.sizes.find((s) => s.w >= fit * Math.min(3, devicePixelRatio) * 0.95) ?? sheet.sizes[sheet.sizes.length - 1]).src), [sheet, fit])
  useEffect(() => {
    if (!near) { setSharp(null); return }
    let gone = false; const src = sheet ? url(sheet.sizes[sheet.sizes.length - 1].src) : sharpest(x.pic, most), e = new Image(); e.src = src
    e.decode().then(() => { if (!gone) setSharp(src) }, () => {}); return () => { gone = true }
  }, [near, x, sheet])
  useEffect(() => { if (!sheet) { cut.current?.getAnimations().forEach((a) => a.cancel()); setThere(null) } else if (there === sheet) lay(false) }, [there, sheet])

  // Fingers, a mouse and a trackpad. What the fingers are doing outlives a new draw, which can come halfway through a pinch.
  const hand = useRef({ fingers: new Map<number, [number, number]>(), pace: new Pace(), axis: '', start: [0, 0], base: [0, 0, 1, 0, 0, 1, 1], gap: 1, moved: 0, near: false, other: null as { id: number; at: [number, number] } | null }).current
  useEffect(() => {
    const el = box.current!, g = hand, fingers = g.fingers, stop = new AbortController(), o = { signal: stop.signal, passive: false }
    const xy = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const two = () => { const [a, b] = [...fingers.values()]; return { gap: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] } }
    const begin = () => { g.base = [...halt()]; g.near = g.base[2] > fit * 1.05; if (fingers.size === 2) { const t = two(); g.gap = t.gap; g.start = t.mid; g.axis = 'pinch' } else { g.start = [...fingers.values()][0]; g.axis = '' } }
    const sideways = (dx: number) => { for (const e of sides.current?.children ?? []) (e as HTMLElement).style.translate = `${dx}px 0` }
    /** Let go, it always goes where it belongs: all of it back in its place, or close up and inside its own edges. */
    const rest = (vx = 0, vy = 0) => { const a = halt(); run(a[2] < fit * 1.05 ? home() : hold([a[0] + vx * 0.16, a[1] + vy * 0.16, a[2]]), 9, [vx, vy, 0]) }
    // Close up it reaches past its own place, under the words, so one finger of a pinch can land on those.
    const all = el.closest<HTMLElement>('[data-scroll]') ?? el, out = (e: Event) => !el.contains(e.target as Node)
    const take = (id: number, at: [number, number]) => { fingers.set(id, at); el.setPointerCapture(id) }
    all.addEventListener('pointerdown', (e) => {
      if (e.button) return
      if (fingers.size > 1) { e.stopPropagation(); return } // two are enough
      if (out(e)) { if (e.pointerType !== 'touch') return; if (fingers.size !== 1) { g.other = { id: e.pointerId, at: xy(e) }; return } take(e.pointerId, xy(e)) }
      else if (g.other && !fingers.size) { take(g.other.id, g.other.at); g.other = null }
      if (!fingers.size) { g.moved = 0; g.pace = new Pace() }
      fingers.set(e.pointerId, xy(e)); g.pace.add(e); begin()
      if (fingers.size > 1) { g.moved = 99; setSwiping(false) }
      if (g.near || fingers.size > 1) e.stopPropagation() // close up, a finger moves the picture and not the sheet it's on
    }, o)
    el.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return
      fingers.set(e.pointerId, xy(e))
      if (fingers.size === 2) {
        e.stopPropagation() // the sheet stays where it is
        const { base, start } = g, t = two(), w = clamp(base[2] * (t.gap / g.gap), fit * 0.8, most * 1.15), k = w / base[2]; g.moved = 99
        put(part && w < fit ? home() : through([t.mid[0] - (start[0] - base[0]) * k, t.mid[1] - (start[1] - base[1]) * k, w])); return
      }
      g.pace.add(e)
      const p = fingers.get(e.pointerId)!, dx = p[0] - g.start[0], dy = p[1] - g.start[1], far = Math.hypot(dx, dy); g.moved = Math.max(g.moved, far)
      if (!g.axis) {
        if (far < 6) return
        g.axis = g.near ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'x' : 'none'; if (g.axis !== 'none') el.setPointerCapture(e.pointerId); if (g.axis === 'x') setSwiping(true)
        if (move.current.length) { g.base = [...halt()]; g.start = p; return } // the finger a pinch left behind catches it on its way
      }
      const { base } = g
      if (g.axis === 'pan') { const to = [base[0] + dx, base[1] + dy, base[2]], h = hold(to); put(through([h[0] + Math.sign(to[0] - h[0]) * resist(Math.abs(to[0] - h[0]), 120), h[1] + Math.sign(to[1] - h[1]) * resist(Math.abs(to[1] - h[1]), 120), to[2]])) }
      if (g.axis === 'x') { const open = beside[dx < 0 ? 1 : 0] && !whole, d = open ? dx : Math.sign(dx) * resist(Math.abs(dx), 90); put(aside(base, d)); sideways(d) }
    }, o)
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      // One finger of a pinch is up first. It settles then, and only close up does the other one go on moving it.
      if (fingers.size) { rest(); g.near = cur.current[2] > fit * 1.05; g.start = [...fingers.values()][0]; g.axis = g.near ? '' : 'none'; g.pace = new Pace(); return }
      const [vx, vy] = g.axis === 'x' || g.axis === 'pan' ? g.pace.speed(e) : [0, 0]
      if (g.axis === 'x') {
        const d = cur.current[0] - g.base[0], dir = d < 0 ? 1 : -1, far = Math.abs(d) > el.clientWidth * 0.22 || (Math.abs(vx) > 450 && Math.sign(vx) === -dir)
        const ghost = win.current!.cloneNode(true) as HTMLElement
        if (e.type === 'pointerup' && far && !whole && beside[dir > 0 ? 1 : 0] && onSwipe(dir, d)) { old.current!.replaceChildren(ghost); if (!still) ghost.animate({ transform: ['none', `translateX(${-dir * (el.clientWidth + GAP) - d}px)`] }, { duration: 320, easing: ARRIVE, fill: 'forwards' }).finished.finally(() => ghost.remove()); else ghost.remove() } else run(home(), CLOSE, [vx, 0, 0, vx])
      } else if (!move.current.length) rest(vx, vy)
      setSwiping(false); g.axis = ''
    }
    el.addEventListener('pointerup', up, o); el.addEventListener('pointercancel', up, o)
    // The sheet has taken this finger for a pull.
    el.addEventListener('lostpointercapture', (e) => { if (!el.hasPointerCapture(e.pointerId)) up(e) }, o)
    all.addEventListener('pointermove', (e) => { if (g.other?.id === e.pointerId) g.other.at = xy(e) }, o)
    for (const k of ['pointerup', 'pointercancel'] as const) all.addEventListener(k, (e) => { if (g.other?.id === e.pointerId) g.other = null }, o)
    // A pinch is never a scroll.
    all.addEventListener('touchmove', (e) => { if (fingers.size > 1 && e.cancelable) e.preventDefault() }, o)
    // A press on the picture comes closer where it was pressed, and the next one goes back. A press beside it closes.
    el.addEventListener('click', (e) => { if (g.moved > 6) return; const [px, py] = xy(e), [, , w, l, t, ww, hh] = now(); if (px < l || py < t || px > l + ww || py > t + hh) { if (!small) onEmpty(); return } if (w > fit * 1.05) run(home()); else if (most > fit * 1.15) zoomTo(Math.min(most, fit * (part ? 1.8 : 2.6)), px, py) }, o)
    el.addEventListener('wheel', (e) => {
      const a = now(), close = a[2] > fit * 1.05; if (!e.ctrlKey && !close) return
      e.preventDefault(); halt(); const [px, py] = xy(e)
      if (e.ctrlKey) { const w = clamp(a[2] * Math.exp(-e.deltaY * 0.012), fit, most), k = w / a[2]; put(hold([px - (px - a[0]) * k, py - (py - a[1]) * k, w])); setNear(w > fit * 1.05) } else put(hold([a[0] - e.deltaX, a[1] - e.deltaY, a[2]]))
    }, o)
    return () => stop.abort()
  })

  const can = most > fit * 1.15
  return (
    <div class="ar-stage" ref={box} style={small ? { '--tall': `${Math.min((size.w || innerWidth - 30) - 2 * EDGE, sheet ? sheet.width / dense : x.cap) / shape + 2 * EDGE}px` } : undefined} data-near={near || undefined} data-can={can || undefined}>
      <div class="ar-was" ref={old} aria-hidden="true" />
      {swiping && small && <div class="ar-sides" ref={sides} aria-hidden="true">{beside.map((y, n) => y && <img key={y.id} class="dw-print" src={sharpest(y.pic, Math.min(y.cap, size.w))} alt="" style={(() => { const w = fitOf(y.shape, y.cap), W = size.w; return { width: `${w + 2 * EDGE}px`, height: `${w / y.shape + 2 * EDGE}px`, left: `${(W - w) / 2 - EDGE + (n ? 1 : -1) * (W + GAP)}px`, top: 0 } })()} />)}</div>}
      <div class="ar-win" ref={win} key={x.id}>
        <span class="ar-edge dw-print" />
        <div class="ar-look">
          <div class="ar-held" ref={held} style={{ width: `${fit}px`, height: `${fit / shape}px` }}>
            {sheet && <img class="ar-whole" src={sharp ?? pageSrc!} alt={whole ? 'The whole page' : altFor(x.pic)} draggable={false} onLoad={() => setThere(sheet)} onError={() => setNoPage(sheet)} />}
            {(!sheet || spot) && <div class="ar-cut" ref={cut} aria-hidden={sheet ? 'true' : undefined} style={spot ? { left: `${spot[0] * 100}%`, top: `${spot[1] * 100}%`, width: `${spot[2] * 100}%`, height: `${spot[3] * 100}%` } : undefined}><Pic pic={x.pic} src={sheet ? sharpest(x.pic, fit * spot![2]) : sharp ?? usual!} /></div>}
            {(sheet ? gold : row ? [row] : []).map((g, n) => <Band key={n} row={g} shape={shape} />)}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Pale gold on the row the title is about. It leans the way the row does. */
export const Band = ({ row: [x, y, w, h, drop], shape }: { row: Row; shape: number }) => <span class="ar-band dw-mark" aria-hidden="true" style={{ left: `${x * 100}%`, top: `${(y + drop * x) * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, transform: drop ? `skewY(${Math.atan(drop / shape)}rad)` : undefined }} />

/** Its small copy is already here from the wall, so it shows at once and the sharp one lands on top. */
function Pic({ pic, src }: { pic: Picture; src: string }) {
  const [ready, setReady] = useState(pic.sizes[0].src), [here, setHere] = useState(true), land = () => { setReady(src); setHere(true) }, { bad, busy, again, lose } = useAgain(src, land)
  useEffect(() => { let gone = false; const e = new Image(); e.src = src; e.decode().then(() => { if (!gone) land() }, () => { if (!gone) lose() }); return () => { gone = true } }, [src])
  // With only the small copy here, that's what shows.
  if (bad && !here) return <Lost busy={busy} again={again} />
  return <img class="ar-pic" src={ready} alt={altFor(pic)} draggable={false} style={here ? undefined : { visibility: 'hidden' }} onError={() => setHere(false)} />
}
