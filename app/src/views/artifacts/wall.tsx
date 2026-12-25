import type { ComponentChildren } from 'preact'
import { createContext } from 'preact'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { tidy } from '../../ui/bits.tsx'
import { layWall, sizesFor, tallOf, total, type Cell, type Row } from './layout.ts'
import { EDGE, LOOSE, NEAR, PHONE_ROOM } from './look.ts'
import { leadOf, type Made } from './made.ts'
import { centuryOf, halves, type Piece, type Sort } from './pieces.ts'

/** The smallest file that's still sharp this wide. */
export const sharpest = (x: Picture, wide: number) => { const need = wide * Math.min(3, devicePixelRatio || 1); return (x.sizes.find((s) => s.w >= need * 0.95) ?? x.sizes[x.sizes.length - 1]).src }

/** How far a row is from the screen: 0 is far, 1 is close enough for a small copy, 2 for a sharp one. */
type Near = 0 | 1 | 2
const Watch = createContext<((el: Element, tell: (n: Near) => void) => () => void) | null>(null)

/** Two circles around the screen. A row says when it comes into each, and lets go of its pictures when it leaves the wide one. */
function useWatch(root: { current: Element | null }) {
  const [watch, set] = useState<((el: Element, tell: (n: Near) => void) => () => void) | null>(null)
  useLayoutEffect(() => {
    const at = new Map<Element, { in1: boolean; in2: boolean; tell(n: Near): void }>()
    const eye = (key: 'in1' | 'in2', screens: number) => new IntersectionObserver((all) => { for (const e of all) { const x = at.get(e.target); if (!x) continue; x[key] = e.isIntersecting; x.tell(x.in2 ? 2 : x.in1 ? 1 : 0) } }, { root: root.current!.closest('.view-in'), rootMargin: `${screens * 100}% 0px` })
    const a = eye('in1', NEAR.small), b = eye('in2', NEAR.sharp)
    set(() => (el: Element, tell: (n: Near) => void) => { at.set(el, { in1: false, in2: false, tell }); a.observe(el); b.observe(el); return () => { at.delete(el); a.unobserve(el); b.unobserve(el) } })
    return () => { a.disconnect(); b.disconnect() }
  }, [])
  return watch
}

/** A picture that arrives small, turns sharp once its sharp copy is ready to draw, and is let go when it's far away. */
function Shot({ pic, wide, near, style }: { pic: Picture; wide: number; near: Near; style: Record<string, string | undefined> }) {
  const [src, setSrc] = useState<string | null>(null), [bad, setBad] = useState(false)
  const small = pic.sizes[0].src, sharp = sharpest(pic, wide)
  useEffect(() => {
    if (!near) { setSrc(null); return }
    if (near === 1) { setSrc((was) => was ?? small); return }
    if (src === sharp) return
    let gone = false; const t = setTimeout(() => { if (!gone) setSrc((was) => was ?? small) }, 60) // already on this Mac, the sharp one beats this
    const e = new Image(); e.src = sharp
    e.decode().then(() => { if (!gone) { clearTimeout(t); setBad(false); setSrc(sharp) } }, () => { if (!gone) setSrc((was) => was ?? small) })
    return () => { gone = true; clearTimeout(t) }
  }, [near, sharp])
  if (bad) return <span class="no-shot">The picture didn’t load</span>
  return src ? <img src={src} alt="" style={style} draggable={false} decoding="async" onError={() => { if (src !== sharp) setSrc(sharp); else setBad(true) }} /> : null
}

function Hung({ x, c, tall, slide, start, near, hidden, dim, onOpen }: { x: Piece; c: Cell; tall: number; slide: boolean; start: number; near: Near; hidden: boolean; /** Somebody else is being looked for */ dim: boolean; onOpen(): void }) {
  const wide = c.room - 2 * EDGE, off = slide ? Math.min(Math.max(0, start * c.w - 8), Math.max(0, c.w - wide)) : 0
  return (
    <div role="listitem" class={`hung${dim ? ' is-dim' : ''}`} style={{ width: `${c.room}px` }}>
      <button data-id={x.id} onClick={onOpen}>
        <span class="shelf" style={{ height: `${tall + 2 * EDGE}px` }}>
          <span class="dw-print" data-off={off} style={{ width: `${(slide ? wide : c.w) + 2 * EDGE}px`, height: `${c.h + 2 * EDGE}px`, visibility: hidden ? 'hidden' : undefined }}>
            <span class="glass-in"><Shot pic={x.pic} wide={c.w} near={near} style={{ width: `${c.w}px`, height: `${c.h}px`, marginLeft: off ? `${-off}px` : undefined }} /></span>
          </span>
        </span>
        <span class="dw-caption">{tidy(x.title)}</span>
        {x.under && <span class="dw-small">{tidy(x.under)}</span>}
      </button>
    </div>
  )
}

function Line({ row, pieces, room, made, hidden, lit, onOpen }: { row: Row; pieces: Piece[]; room: number; made: Made; hidden: string | null; lit: ReadonlySet<string> | null; onOpen(id: string): void }) {
  const el = useRef<HTMLDivElement>(null), watch = useContext(Watch), [near, setNear] = useState<Near>(0)
  useEffect(() => (watch ? watch(el.current!, setNear) : undefined), [watch])
  const hang = (c: Cell, tall: number) => { const x = pieces[c.i]; return <Hung key={x.id} x={x} c={c} tall={tall} slide={row.kind === 'slide'} start={leadOf(made, x)} near={near} hidden={hidden === x.id} dim={!!lit && !x.people.some((id) => lit.has(id))} onOpen={() => onOpen(x.id)} /> }
  const gap = sizesFor(room).gap, tall = Math.max(...row.cells.map(tallOf)), wide = total(row.cells, gap)
  return (
    <div class="line" role="presentation" ref={el} data-year={row.year ?? ''} style={{ gap: `${gap}px`, justifyContent: !row.full && room - wide <= LOOSE * (row.cells.length - 1) ? 'space-between' : undefined }}>
      {row.cells.map((c) => {
        if (!c.under) return hang(c, tall)
        // Two strips in one column. The lower one stands on the same line as the pictures beside it.
        return <div key={pieces[c.i].id} class="stack" role="presentation" style={{ width: `${c.room}px` }}><div class="stack-top" role="presentation" style={{ minHeight: `${tall - c.under.h}px` }}>{hang(c, c.h)}</div>{hang({ ...c.under, room: c.room }, c.under.h)}</div>
      })}
    </div>
  )
}

export function Wall({ pieces, sort, made, hidden, inert, lit, years, children, onOpen }: { /** everybody Find Someone has found so far */ lit: ReadonlySet<string> | null; pieces: Piece[]; sort: Sort; made: Made; /** the one that's open, so its place on the wall is empty */ hidden: string | null; inert: boolean; /** whether there's room for the list of years */ years: boolean; children?: ComponentChildren; onOpen(id: string): void }) {
  const el = useRef<HTMLDivElement>(null), [room, setRoom] = useState(0), watch = useWatch(el)
  useLayoutEffect(() => {
    const look = () => setRoom(Math.floor(el.current!.clientWidth)), o = new ResizeObserver(look); look(); o.observe(el.current!)
    return () => o.disconnect()
  }, [])
  const phone = room < PHONE_ROOM
  const parts = useMemo(() => (room ? (phone && sort === 'photos' ? halves(pieces) : [{ label: '', pieces }]).map((p) => ({ ...p, rows: layWall(p.pieces, room) })) : []), [pieces, sort, room])
  const stops = useMemo(() => { const out = new Map<string, number>(); for (const r of parts.flatMap((p) => p.rows)) { const c = centuryOf(r.year ?? null); if (c && !out.has(c)) out.set(c, r.year!) } return [...out.keys()] }, [parts])
  return (
    <>
      {/* Before the wall, so the keyboard comes to it without going past every picture. */}
      {years && !phone && stops.length > 1 && <Years wall={el} stops={stops} inert={inert} />}
      <div class="wall" ref={el} inert={inert || undefined}>
        <Watch.Provider value={watch}>
          {parts.map((p) => (
            <section key={p.label} aria-label={p.label || undefined}>
              {p.label && <h2 class="dw-part">{p.label}</h2>}
              <div role="list">{p.rows.map((r) => <Line key={r.cells.map((c) => p.pieces[c.i].id).join(' ')} row={r} pieces={p.pieces} room={room} made={made} hidden={hidden} lit={lit} onOpen={onOpen} />)}</div>
            </section>
          ))}
        </Watch.Provider>
        {room > 0 && !pieces.length && <p class="dw-story">Nothing here yet.</p>}
      </div>
      {children}
    </>
  )
}

/** The years down the right edge. It runs the way the wall runs, so today is at the top. */
function Years({ wall, stops, inert }: { wall: { current: HTMLElement | null }; stops: string[]; inert: boolean }) {
  const [now, setNow] = useState(stops[0])
  const first = (stop: string) => [...wall.current!.querySelectorAll<HTMLElement>('.line')].find((r) => r.dataset.year && centuryOf(+r.dataset.year) === stop)
  const TOP = 96 // where the first row sits, clear of the controls
  useEffect(() => {
    const box = wall.current!.closest<HTMLElement>('.view-in')!; let frame = 0
    const look = () => { frame = 0; const top = box.getBoundingClientRect().top + box.clientHeight * 0.4; let at = stops[0]; for (const s of stops) { const r = first(s); if (r && r.getBoundingClientRect().top <= top) at = s } setNow(at) }
    const on = () => { frame ||= requestAnimationFrame(look) }
    look(); box.addEventListener('scroll', on, { passive: true }); return () => { box.removeEventListener('scroll', on); cancelAnimationFrame(frame) }
  }, [stops])
  const go = (s: string, byKey: boolean) => { const box = wall.current!.closest<HTMLElement>('.view-in')!, r = first(s); if (r) box.scrollTop += r.getBoundingClientRect().top - box.getBoundingClientRect().top - TOP; setNow(s); if (byKey) r?.querySelector('button')?.focus({ preventScroll: true }) }
  return <nav class="years dw-glass" aria-label="Years" inert={inert || undefined}>{stops.map((s) => <button key={s} class={s.length > 4 ? 'is-word' : undefined} aria-current={s === now || undefined} onClick={(e) => go(s, !e.detail)}>{s}</button>)}</nav>
}
