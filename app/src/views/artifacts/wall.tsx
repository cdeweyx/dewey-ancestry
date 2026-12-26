import type { ComponentChildren } from 'preact'
import { createContext } from 'preact'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { tidy } from '../../ui/bits.tsx'
import { useBack } from '../../ui/back.ts'
import { layColumns } from './columns.ts'
import { layPhone, tallOf, total, type Cell, type Row } from './layout.ts'
import { COLUMNS, EDGE, LOOSE, NEAR, PHONE, PHONE_ROOM, SIDEWAYS } from './look.ts'
import { firstOf, leadOf, NONE, type Made } from './made.ts'
import { leastOf, typeOf, wordsOf, type Type } from './measure.ts'
import { centuryOf, halves, only, SORTS, type Piece, type Sort } from './pieces.ts'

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
  const small = pic.sizes[0].src, sharp = sharpest(pic, wide), [turn, setTurn] = useState(0)
  // One that failed, or stopped at its small copy, asks again when the connection is back.
  useBack(bad || (near === 2 && !!src && src !== sharp), () => { setBad(false); setTurn((n) => n + 1) })
  useEffect(() => {
    if (!near) { setSrc(null); return }
    if (near === 1) { setSrc((was) => was ?? small); return }
    if (src === sharp) return
    let gone = false; const t = setTimeout(() => { if (!gone) setSrc((was) => was ?? small) }, 60) // already on this Mac, the sharp one beats this
    const e = new Image(); e.src = sharp
    e.decode().then(() => { if (!gone) { clearTimeout(t); setBad(false); setSrc(sharp) } }, () => { if (!gone) setSrc((was) => was ?? small) })
    return () => { gone = true; clearTimeout(t) }
  }, [near, sharp, turn])
  if (bad) return <span class="ar-no-shot">The picture didn’t load</span>
  return src ? <img src={src} alt="" style={style} draggable={false} decoding="async" onError={() => { if (src !== sharp) setSrc(sharp); else setBad(true) }} /> : null
}

/** The line under a title. The doubt in it goes on a line of its own before it's ever broken in two. */
export const Under = ({ x }: { x: Pick<Piece, 'under' | 'sure'> }) => { const at = x.sure ? x.under.lastIndexOf(x.sure) : -1; return at < 0 ? <>{tidy(x.under)}</> : <>{tidy(x.under.slice(0, at))}<span class="ar-sure">{tidy(x.sure)}</span></> }

function Hung({ x, c, over = 0, slide, start, near, hidden, dim, onOpen }: { x: Piece; c: Cell; /** the empty wall over it, when it's lower than its row */ over?: number; slide: boolean; start: number; near: Near; hidden: boolean; /** Somebody else is being looked for */ dim: boolean; onOpen(): void }) {
  const wide = c.room - 2 * EDGE, off = slide ? Math.min(Math.max(0, start * c.w - 8), Math.max(0, c.w - wide)) : 0, [down, h] = c.part ?? [0, c.h]
  return (
    <div role="listitem" class={`ar-hung${dim ? ' is-dim' : ''}`} style={{ width: `${c.room}px`, height: c.words ? `${over + h + 2 * EDGE + c.words}px` : undefined }}>
      <button data-id={x.id} onClick={onOpen}>
        <span class="ar-shelf" style={{ height: `${over + h + 2 * EDGE}px` }}>
          <span class="dw-print" data-off={off} data-part={c.part ? '' : undefined} style={{ width: `${(slide ? wide : c.w) + 2 * EDGE}px`, height: `${h + 2 * EDGE}px`, visibility: hidden ? 'hidden' : undefined }}>
            <span class="ar-glass-in"><Shot pic={x.pic} wide={c.w} near={near} style={{ width: `${c.w}px`, height: `${c.h}px`, marginLeft: off ? `${-off}px` : undefined, marginTop: down ? `${-down}px` : undefined }} /></span>
          </span>
        </span>
        <span class="dw-caption">{tidy(x.title)}</span>
        {x.under && <span class="dw-small"><Under x={x} /></span>}
      </button>
    </div>
  )
}

function Line({ row, pieces, room, gap, made, hidden, lit, onOpen }: { row: Row; pieces: Piece[]; room: number; gap: number; made: Made; hidden: string | null; lit: ReadonlySet<string> | null; onOpen(id: string): void }) {
  const el = useRef<HTMLDivElement>(null), watch = useContext(Watch), [near, setNear] = useState<Near>(0)
  useEffect(() => (watch ? watch(el.current!, setNear) : undefined), [watch])
  const tall = Math.max(...row.cols.map(tallOf))
  const hang = (c: Cell, over?: number) => { const x = pieces[c.i]; return <Hung key={x.id} x={x} c={c} over={over} slide={!!row.slide} start={leadOf(made, x)} near={near} hidden={hidden === x.id} dim={!!lit && !x.people.some((id) => lit.has(id))} onOpen={() => onOpen(x.id)} /> }
  return (
    <div class="ar-line" role="presentation" ref={el} data-year={row.year ?? ''} style={{ gap: `${gap}px`, justifyContent: !row.full && room - total(row.cols, gap) <= LOOSE * (row.cols.length - 1) ? 'space-between' : undefined }}>
      {row.cols.map((c) => { const over = tall - tallOf(c); return c.length < 2 ? hang(c[0], over) : <div key={pieces[c[0].i].id} class="ar-stack" role="presentation" style={{ width: `${c[0].room}px` }}>{c.map((x, n) => hang(x, n ? 0 : over))}</div> })}
    </div>
  )
}

interface Part { label: string; pieces: Piece[]; rows: Row[] }
/** Every wall that's been worked out, so coming back to one is free. */
const done = new WeakMap<Piece[], Map<string, Part[]>>()
/** The wall at one width. `type` is the app's own type on this screen. */
function lay(pieces: Piece[], sort: Sort, room: number, small: boolean, made: Made, type: Type & { ready: boolean }): Part[] {
  const had = done.get(pieces) ?? new Map<string, Part[]>(), key = `${sort} ${room} ${small} ${type.ready} ${type.lines} ${small && Object.keys(made.first)}`, was = had.get(key); if (was) return was
  const said = (x: Piece): [string, string, string, Type] => [tidy(x.title), tidy(x.sure ? x.under.slice(0, x.under.lastIndexOf(x.sure)) : x.under), tidy(x.sure), type]
  const rows = (all: Piece[]) => (small && room < PHONE_ROOM ? layPhone(all.map((x) => ({ ...x, least: leastOf(...said(x), PHONE.lines, PHONE.wide), ...(sort === 'records' && { lead: firstOf(made, x) }) })), room) : layColumns(all.map((x) => ({ ...x, words: wordsOf(...said(x)), least: leastOf(...said(x)) })), room, small ? SIDEWAYS : COLUMNS))
  const parts = (small && sort === 'photos' ? halves(pieces) : [{ label: '', pieces }]).map((p) => ({ ...p, rows: rows(p.pieces) }))
  if (had.size > 12) had.clear() // a window dragged wider asks for one after another
  done.set(pieces, had.set(key, parts)); return parts
}

export function Wall({ all, pieces, sort, small, made, hidden, inert, lit, years, children, onOpen }: { /** the whole collection, so the other choices can be worked out ahead */ all: Piece[]; small: boolean; /** everybody Find Someone has found so far */ lit: ReadonlySet<string> | null; pieces: Piece[]; sort: Sort; /** null until what was read off by hand is here, since a phone's records open by it */ made: Made | null; /** the one that's open, so its place on the wall is empty */ hidden: string | null; inert: boolean; /** whether there's room for the list of years */ years: boolean; children?: ComponentChildren; onOpen(id: string): void }) {
  const el = useRef<HTMLDivElement>(null), [room, setRoom] = useState(0), watch = useWatch(el)
  useLayoutEffect(() => {
    const look = () => setRoom(Math.floor(el.current!.clientWidth)), o = new ResizeObserver(look); look(); o.observe(el.current!)
    return () => o.disconnect()
  }, [])
  const upright = small && room < PHONE_ROOM
  // Its words are measured in the real type, so it's done again if that type was still on its way.
  const probe = useRef<HTMLSpanElement>(null), [type, setType] = useState<(Type & { ready: boolean }) | null>(null)
  useLayoutEffect(() => {
    let gone = false; const look = () => typeOf(probe.current!.children[0], probe.current!.children[1]), t = look(); setType(t)
    if (!t.ready) document.fonts.ready.then(() => { if (!gone) setType(look()) })
    return () => { gone = true }
  }, [])
  const known = made ?? NONE, set = room > 0 && !!type && (!upright || sort === 'photos' || !!made)
  const parts = useMemo(() => (set ? lay(pieces, sort, room, small, known, type!) : []), [pieces, sort, room, small, set, type, upright && made])
  // The other choices, while nobody is waiting, so pressing one shows it at once.
  useEffect(() => {
    if (!set) return
    const rest = SORTS.filter((s) => s.id !== sort && !(small && s.id === 'all')).map((s) => s.id), soon = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300)), drop = window.cancelIdleCallback ?? clearTimeout
    let id = 0; const next = () => { const s = rest.shift(); if (s) { lay(only(all, s), s, room, small, known, type!); id = soon(next) } }
    id = soon(next); return () => drop(id)
  }, [all, parts])
  const stops = useMemo(() => { const out = new Map<string, number>(); for (const r of parts.flatMap((p) => p.rows)) { const c = centuryOf(r.year ?? null); if (c && !out.has(c)) out.set(c, r.year!) } return [...out.keys()] }, [parts])
  return (
    <>
      {/* Before the wall, so the keyboard comes to it without going past every picture. */}
      {years && !small && stops.length > 1 && <Years wall={el} stops={stops} inert={inert} />}
      <span ref={probe} hidden><span class="dw-caption" /><span class="dw-small ar-measure" /></span>
      <div class="ar-wall" ref={el} inert={inert || undefined}>
        <Watch.Provider value={watch}>
          {parts.map((p) => (
            <section key={p.label} aria-label={p.label || undefined}>
              {p.label && <h2 class="dw-part">{p.label}</h2>}
              <div role="list">{p.rows.map((r) => <Line key={r.cols.flat().map((c) => p.pieces[c.i].id).join(' ')} row={r} pieces={p.pieces} room={room} gap={upright ? PHONE.gap : COLUMNS.gap} made={known} hidden={hidden} lit={lit} onOpen={onOpen} />)}</div>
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
  const first = (stop: string) => [...(wall.current?.querySelectorAll<HTMLElement>('.ar-line') ?? [])].find((r) => r.dataset.year && centuryOf(+r.dataset.year) === stop)
  useEffect(() => {
    const box = wall.current?.closest<HTMLElement>('.view-in'); if (!box) return // this can run a moment after somebody has left, and then there's no wall
    let frame = 0
    const look = () => { frame = 0; const top = box.getBoundingClientRect().top + Math.min(box.clientHeight, innerHeight) * 0.4; let at = stops[0]; for (const s of stops) { const r = first(s); if (r && r.getBoundingClientRect().top <= top) at = s } setNow(at) }
    const on = () => { frame ||= requestAnimationFrame(look) }
    look(); box.addEventListener('scroll', on, { passive: true }); return () => { box.removeEventListener('scroll', on); cancelAnimationFrame(frame) }
  }, [stops])
  const go = (s: string, byKey: boolean) => { const r = first(s); r?.scrollIntoView(); /* its scroll margin stops it clear of the fade under the controls */ setNow(s); if (byKey) r?.querySelector('button')?.focus({ preventScroll: true }) }
  return <nav class="ar-years dw-years dw-glass" aria-label="Years" inert={inert || undefined}>{stops.map((s) => <button key={s} class="dw-years-one" aria-current={s === now || undefined} onClick={(e) => go(s, !e.detail)}>{s}</button>)}</nav>
}
