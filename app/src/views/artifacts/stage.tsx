import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { altFor } from '../../ui/bits.tsx'
import { ARRIVE, CALM, Pace, resist, settle, STILL, type Moving } from '../../motion.ts'
import { EDGE } from './look.ts'
import type { Page, Row } from './made.ts'
import type { Piece } from './pieces.ts'
import { sharpest } from './wall.tsx'

/** A place on the screen, in pixels. */
export interface Box { x: number; y: number; w: number; h: number }
/** What's asked of the stage from outside. */
export interface StageHandle {
  /** Where the picture is now, wherever it is on its way */
  where(): Box
  /** Starts at that place and settles where it belongs. With no place, it fades in. */
  comeFrom(at: Box | null): void
  goTo(at: Box, end: () => void): void
  arrive(dir: number, at: number | null): void
  look(part: [number, number, number, number]): void
  closer(by: number): void
  /** Back to the whole picture. False when it's there already. */
  out(): boolean
  /** Moves along a picture that's close up. False when there's nothing to move along. */
  pan(x: number, y: number): boolean
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const GAP = 40, OPEN = 13.7, CLOSE = 18 // the shared system's springs: .46 to open, .35 to close

/**
 * Where one picture is looked at. What's on it is three numbers: its left, its top and its width, so it can grow out of the wall, be
 * swiped away, come closer, or pull back until its whole page is around it, and be caught anywhere on the way.
 */
export function Stage({ handle, x, row, page, base, small, still, beside, onSwipe, onEmpty }: { handle: { current: StageHandle | null }; x: Piece; row: Row | null; page: Page | null; base: string | null; small: boolean; still: boolean; /** the ones before and after */ beside: (Piece | undefined)[]; onSwipe(dir: number, at: number): boolean; onEmpty(): void }) {
  const box = useRef<HTMLDivElement>(null), held = useRef<HTMLDivElement>(null), sides = useRef<HTMLDivElement>(null), old = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 }), [near, setNear] = useState(false), [swiping, setSwiping] = useState(false)
  useLayoutEffect(() => { const look = () => { const e = box.current!; setSize((s) => (s.w === e.clientWidth && s.h === e.clientHeight ? s : { w: e.clientWidth, h: e.clientHeight })) }, o = new ResizeObserver(look); look(); o.observe(box.current!); return () => { o.disconnect() } }, [])
  const dense = Math.min(2, Math.max(1, devicePixelRatio)), at = page?.at ?? null, shape = page ? page.width / page.height : x.shape
  const room = () => ({ w: Math.max(1, (box.current?.clientWidth || size.w) - 2 * EDGE), h: Math.max(1, (box.current?.clientHeight || size.h) - 2 * EDGE) })
  /** How wide it is when all of it fits: never past its own pixels. */
  const fitOf = (s: number, cap: number) => { const { w, h } = room(); return Math.min(w, h * s, cap) }
  const fit = fitOf(shape, page ? page.width / dense : x.cap)
  const most = page ? Math.max(fit, Math.min(page.width, page.sizes[page.sizes.length - 1].w)) : Math.max(fit, x.pic.max ?? x.pic.width)
  const cur = useRef([0, 0, 1]), move = useRef<Moving | null>(null)
  const home = (): number[] => { const w = box.current?.clientWidth || size.w, h = box.current?.clientHeight || size.h; return [(w - fit) / 2, small ? EDGE : (h - fit / shape) / 2, fit] }
  /** Close up, it can't be moved past its own edges. */
  const hold = ([l, t, w]: number[]): number[] => {
    const W = box.current!.clientWidth, H = box.current!.clientHeight, w1 = clamp(w, fit, most), h1 = w1 / shape, h0 = home()
    return [w1 <= W ? (W - w1) / 2 : clamp(l, W - w1 - EDGE, EDGE), h1 <= H ? (small && w1 === fit ? h0[1] : (H - h1) / 2) : clamp(t, H - h1 - EDGE, EDGE), w1]
  }
  const draw = ([l, t, w]: number[]) => ({ transform: `translate(${l}px,${t}px) scale(${w / fit})` })
  const put = (n: number[]) => { cur.current = n; if (held.current) held.current.style.transform = draw(n).transform }
  const now = () => move.current?.now().x ?? cur.current
  const halt = () => { const m = move.current; if (m) { move.current = null; put(m.stop().x) } return cur.current }
  const run = (to: number[], k = OPEN, speed: number[] = [], end?: () => void) => {
    const a = halt(); put(to); setNear(to[2] > fit * 1.05)
    if (still) { end?.(); return }
    move.current = settle(held.current!, a, to, speed, draw, () => { move.current = null; end?.() }, k)
  }
  const zoomTo = (w: number, cx?: number, cy?: number) => { const W = box.current!.clientWidth, H = box.current!.clientHeight, a = now(), px = cx ?? W / 2, py = cy ?? H / 2, w1 = clamp(w, fit, most), k = w1 / a[2]; run(w1 <= fit * 1.001 ? home() : hold([px - (px - a[0]) * k, py - (py - a[1]) * k, w1])) }

  // The picture's own place in what's on the stage: all of it, or its line on the whole page.
  const picIn = ([l, t, w]: number[]): number[] => (at ? [l + at[0] * w, t + at[1] * (w / shape), at[2] * w] : [l, t, w])
  const holding = (b: Box): number[] => { const r = box.current!.getBoundingClientRect(), l = b.x - r.left, t = b.y - r.top; if (!at) return [l, t, b.w]; const w = b.w / at[2]; return [l - at[0] * w, t - at[1] * (w / shape), w] }

  handle.current = {
    where: () => { const r = box.current!.getBoundingClientRect(), [l, t, w] = picIn(now()); return { x: r.left + l, y: r.top + t, w, h: w / x.shape } },
    comeFrom: (b) => {
      halt()
      if (!b || (page && !at)) { put(home()); held.current!.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE }); return }
      put(holding(b)); held.current!.querySelector('.whole')?.animate({ opacity: [0, 1] }, { duration: CALM, easing: ARRIVE }); run(home())
    },
    goTo: (b, end) => run(holding(b), CLOSE, [], end),
    arrive: (dir, carried) => {
      const w = box.current!.clientWidth, h = home(); halt()
      if (carried === null) { put(h); held.current!.animate({ opacity: [0, 1], transform: [draw([h[0] + dir * 28, h[1], h[2]]).transform, draw(h).transform] }, { duration: CALM, easing: ARRIVE }); return }
      put([h[0] + carried + dir * (w + GAP), h[1], h[2]]); run(h, OPEN)
    },
    look: ([px, py, pw, ph]) => { const W = box.current!.clientWidth, H = box.current!.clientHeight, w = clamp(Math.min((W * 0.9) / pw, ((H * 0.8) / ph) * shape), fit, most); run(hold([W / 2 - (px + pw / 2) * w, H / 2 - (py + ph / 2) * (w / shape), w])) },
    closer: (by) => zoomTo(now()[2] * by),
    out: () => { if (cur.current[2] <= fit * 1.05) return false; run(home()); return true },
    pan: (dx, dy) => { const [l, t, w] = cur.current; if (w <= fit * 1.05) return false; run(hold([l - dx * 120, t - dy * 120, w])); return true },
  }

  // A new picture, a new window, or the whole page: everything starts again from how it fits.
  useLayoutEffect(() => { if (!move.current) { put(home()); setNear(false) } }, [x, page, size.w, size.h, fit])
  useEffect(() => () => { move.current?.stop() }, [])

  // Close up it needs a bigger copy, which takes its place once it's ready to draw.
  const usual = page ? null : sharpest(x.pic, fit), [sharp, setSharp] = useState<string | null>(null)
  const url = (s: string) => (page ? `${base}${s}` : s)
  const pageSrc = useMemo(() => page && url((page.sizes.find((s) => s.w >= fit * devicePixelRatio) ?? page.sizes[page.sizes.length - 1]).src), [page, fit])
  useEffect(() => {
    if (!near) { setSharp(null); return }
    let gone = false; const src = page ? url(page.sizes[page.sizes.length - 1].src) : sharpest(x.pic, most), e = new Image(); e.src = src
    e.decode().then(() => { if (!gone) setSharp(src) }, () => {}); return () => { gone = true }
  }, [near, x, page])

  // Fingers, a mouse and a trackpad.
  useEffect(() => {
    const el = box.current!, fingers = new Map<number, [number, number]>(), stop = new AbortController(), o = { signal: stop.signal, passive: false }
    let pace = new Pace(), axis = '', start = [0, 0], base0 = [0, 0, 1], gap = 0, moved = 0, wasNear = false
    const xy = (e: PointerEvent | WheelEvent | MouseEvent): [number, number] => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    const two = () => { const [a, b] = [...fingers.values()]; return { gap: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] } }
    const begin = () => { base0 = [...halt()]; wasNear = base0[2] > fit * 1.05; if (fingers.size === 2) { const t = two(); gap = t.gap; start = t.mid; axis = 'pinch' } else { start = [...fingers.values()][0]; axis = '' } }
    const sideways = (dx: number) => { for (const e of sides.current?.children ?? []) (e as HTMLElement).style.translate = `${dx}px 0` }
    el.addEventListener('pointerdown', (e) => { if (e.button) return; if (!fingers.size) { moved = 0; pace = new Pace() } fingers.set(e.pointerId, xy(e)); pace.add(e); begin(); if (wasNear || fingers.size > 1) e.stopPropagation() /* close up, a finger moves the picture and not the sheet it's on */ }, o)
    el.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return
      fingers.set(e.pointerId, xy(e)); pace.add(e)
      if (fingers.size === 2) {
        const t = two(), w = clamp(base0[2] * (t.gap / gap), fit * 0.8, most * 1.15), k = w / base0[2]; moved = 99
        put([t.mid[0] - (start[0] - base0[0]) * k, t.mid[1] - (start[1] - base0[1]) * k, w]); return
      }
      const p = fingers.get(e.pointerId)!, dx = p[0] - start[0], dy = p[1] - start[1]; moved = Math.max(moved, Math.hypot(dx, dy))
      if (moved < 6) return
      if (!axis) { axis = wasNear ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'x' : 'none'; if (axis !== 'none') el.setPointerCapture(e.pointerId); if (axis === 'x') setSwiping(true) }
      if (axis === 'pan') { const g = [base0[0] + dx, base0[1] + dy, base0[2]], h = hold(g); put([h[0] + Math.sign(g[0] - h[0]) * resist(Math.abs(g[0] - h[0]), 120), h[1] + Math.sign(g[1] - h[1]) * resist(Math.abs(g[1] - h[1]), 120), g[2]]) }
      if (axis === 'x') { const open = beside[dx < 0 ? 1 : 0] && !page, d = open ? dx : Math.sign(dx) * resist(Math.abs(dx), 90); put([base0[0] + d, base0[1], base0[2]]); sideways(d) }
    }, o)
    const up = (e: PointerEvent) => {
      if (!fingers.delete(e.pointerId)) return
      if (fingers.size) { begin(); return }
      const [vx, vy] = pace.speed(e), a = cur.current
      if (axis === 'x') {
        const d = a[0] - base0[0], dir = d < 0 ? 1 : -1, far = Math.abs(d) > el.clientWidth * 0.22 || (Math.abs(vx) > 450 && Math.sign(vx) === -dir)
        const ghost = held.current!.cloneNode(true) as HTMLElement
        if (e.type === 'pointerup' && far && !page && beside[dir > 0 ? 1 : 0] && onSwipe(dir, d)) { old.current!.replaceChildren(ghost); if (!still) ghost.animate([draw(a), draw([a[0] - dir * (el.clientWidth + GAP), a[1], a[2]])], { duration: 320, easing: ARRIVE, fill: 'forwards' }).finished.finally(() => ghost.remove()); else ghost.remove() } else run(home(), CLOSE, [vx, 0, 0])
        setSwiping(false)
      } else if (axis === 'pinch' || axis === 'pan') { const to = a[2] < fit * 1.05 ? home() : hold([a[0] + vx * 0.16, a[1] + vy * 0.16, a[2]]); run(to, 9, [vx, vy, 0]) }
      axis = ''
    }
    el.addEventListener('pointerup', up, o); el.addEventListener('pointercancel', up, o)
    // A press on the picture comes closer where it was pressed, and the next one goes back. A press beside it closes.
    el.addEventListener('click', (e) => { if (moved > 6) return; const [px, py] = xy(e), [l, t, w] = now(); if (px < l || py < t || px > l + w || py > t + w / shape) { if (!small) onEmpty(); return } if (w > fit * 1.05) run(home()); else if (most > fit * 1.15) zoomTo(Math.min(most, fit * 2.6), px, py) }, o)
    el.addEventListener('wheel', (e) => {
      const a = now(), close = a[2] > fit * 1.05; if (!e.ctrlKey && !close) return
      e.preventDefault(); halt(); const [px, py] = xy(e)
      if (e.ctrlKey) { const w = clamp(a[2] * Math.exp(-e.deltaY * 0.012), fit, most), k = w / a[2]; put(hold([px - (px - a[0]) * k, py - (py - a[1]) * k, w])); setNear(w > fit * 1.05) } else put(hold([a[0] - e.deltaX, a[1] - e.deltaY, a[2]]))
    }, o)
    return () => stop.abort()
  })

  const can = most > fit * 1.15, tall = fit / shape
  return (
    <div class="stage" ref={box} style={small ? { '--tall': `${Math.min((size.w || innerWidth - 30) - 2 * EDGE, page ? page.width / dense : x.cap) / shape + 2 * EDGE}px` } : undefined} data-near={near || undefined} data-can={can || undefined}>
      <div class="was" ref={old} aria-hidden="true" />
      {swiping && <div class="sides" ref={sides} aria-hidden="true">{beside.map((y, n) => y && <img key={y.id} class="dw-print" src={sharpest(y.pic, Math.min(y.cap, size.w))} alt="" style={(() => { const w = fitOf(y.shape, y.cap), W = size.w; return { width: `${w + 2 * EDGE}px`, height: `${w / y.shape + 2 * EDGE}px`, left: `${(W - w) / 2 - EDGE + (n ? 1 : -1) * (W + GAP)}px`, top: small ? 0 : `${(size.h - w / y.shape) / 2 - EDGE}px` } })()} />)}</div>}
      <div class="held" ref={held} key={x.id} style={{ width: `${fit}px`, height: `${tall}px` }}>
        <span class="edge dw-print" />
        {page && <img class="whole" src={sharp ?? pageSrc!} alt="The whole page" draggable={false} />}
        {(!page || at) && <Pic pic={x.pic} src={page ? sharpest(x.pic, fit * (at?.[2] ?? 1)) : sharp ?? usual!} at={at} />}
        {row && (!page || at) && <Band row={at ? [at[0] + row[0] * at[2], at[1] + row[1] * at[3], row[2] * at[2], row[3] * at[3], (row[4] * at[3]) / at[2]] : row} shape={shape} />}
      </div>
    </div>
  )
}

/** Pale gold on the row the title is about. It leans the way the row does. */
export const Band = ({ row: [x, y, w, h, drop], shape }: { row: Row; shape: number }) => <span class="band" aria-hidden="true" style={{ left: `${x * 100}%`, top: `${(y + drop * x) * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, transform: drop ? `skewY(${Math.atan(drop / shape)}rad)` : undefined }} />

/** Its small copy is already here from the wall, so it shows at once and the sharp one lands on top. */
function Pic({ pic, src, at }: { pic: Picture; src: string; at: Page['at'] }) {
  const [bad, setBad] = useState(false), [ready, setReady] = useState(pic.sizes[0].src)
  useEffect(() => { let gone = false; const e = new Image(); e.src = src; e.decode().then(() => { if (!gone) { setBad(false); setReady(src) } }, () => { if (!gone) setBad(true) }); return () => { gone = true } }, [src])
  if (bad && ready !== src) return <span class="no-shot">The picture didn’t load</span>
  return <img class={at ? 'its-line' : 'pic'} src={ready} alt={altFor(pic)} draggable={false} style={at ? { left: `${at[0] * 100}%`, top: `${at[1] * 100}%`, width: `${at[2] * 100}%`, height: `${at[3] * 100}%` } : undefined} />
}
