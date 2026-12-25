import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { firstName } from '../data/family.ts'
import { faceOf } from '../ui/bits.tsx'
import { Case } from '../ui/case.tsx'
import { Icon } from '../ui/icons.tsx'
import type { Eye } from './hand.ts'
import { closer, hold, seenFrom, under } from './hand.ts'
import { BESIDE, build, draw, FACE, liftOf, match, nameOf, poseOf, run, tie, unitOf, yearAt } from './scene.ts'
import type { Row, Spot } from './scene.ts'
import '../styles/system.css'
import '../styles/opening.css'

const WORDS = { line: 'Everyone we’ve found so far.', start: 'Start Here', find: 'Find Someone', bad: 'The map didn’t open.', again: 'Try Again', list: 'Everyone' }
const LOOK = { line: '#a82e1c', edge: '#fafbfa' }
// Everyone is there from the first frame. Then one line thickens, back through the family and over the ocean, and the picture is still.
const WAIT = 100, RUN = 900
/** How long Start here takes to hand over: the closest family glides to where the map has them, and the ground travels with the map as it turns into it. */
export const HAND = 940
/** When the map sets off under it: by then everybody is where the map has them. */
export const LIFT = 340
/** A hand on the picture gets the map at once. The ground turns into it under the hand, and the closest family travels to where the map has them. */
export const TAKE = 760
/** On a phone the map has the closest family very near each other from up there, so their faces are this much of their size when they arrive. */
const SMALL = 0.33
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const YEARS = [1900, 1800, 1700, 1600]

/** How big a face is, half across: You, parents, grandparents, the ones who crossed, and a brother or sister. */
const SIZE = { wide: [44, 40, 35, 27, 29], tall: [24, 22, 20, 15, 17] }

/** The land is asked for at the top of the page. If it still isn't here, the years and the far lines wait for it, and all of it comes up together. */
const arrive = (e: HTMLImageElement | null) => { const on = e?.closest<HTMLElement>('.opening')?.dataset; if (!e || !on || e.complete || on.land) return; on.land = 'late'; const here = () => { on.land = 'here' }; e.decode().then(here, here) }

interface Finger { x: number; y: number; type: string; first: boolean; far: number }
/** What the map needs when it takes over: where the hand has moved the picture to, and any finger that's still down. */
export interface Hand { eye(): Eye; /** The ground in the middle of the screen */ middle(): { x: number; z: number }; /** Remembers where the fingers are now. Calling the result gives them to the map, mid-drag. */ pass(to: HTMLElement): () => void }

export interface OpeningProps { /** The frame has Find Someone and the ways between views, so this has neither */ framed: boolean; hand: { current: Hand | null }; /** Where the map is looking right now */ view(): Eye | null; f: Family; state: 'loading' | 'ok' | 'bad'; still: boolean; waiting: boolean; leaving: boolean; /** Where the map has somebody's face right now, on the screen */ where(id: string): (Spot & { r: number }) | null; /** Where the map has a spot of ground right now, on the screen */ spot(x: number, z: number): Spot | null; /** With `stay`, the map takes over right where it is */ onStart(stay?: boolean): void; onFind(): void; onList(): void; onRetry(): void; /** The map is drawing, so the long loads are over and the line can run */ ready: boolean }

export function Opening({ framed, f, state, still, waiting, leaving, where, spot, onStart, onFind, onList, onRetry, ready, hand, view }: OpeningProps) {
  const [box, setBox] = useState({ W: innerWidth, H: innerHeight })
  const canvas = useRef<HTMLCanvasElement>(null), top = useRef<HTMLCanvasElement>(null), people = useRef<HTMLDivElement>(null), ties = useRef<SVGSVGElement>(null), settled = useRef(false)
  const up = useRef(ready); up.current = ready
  const main = useRef<HTMLElement>(null), finish = useRef(() => {})
  const [held, setHeld] = useState(false), [byHand, setByHand] = useState(false)
  const shape = box.W / box.H < 1 ? 'tall' : 'wide'
  const rows = f.site.tree?.[shape] as Row[] | undefined
  const plate = f.site.tree?.ground?.[shape], unit = unitOf(shape, box.W, box.H)
  const scene = useMemo(() => (rows ? build(rows, shape, box.W, box.H) : null), [rows, shape, box.W, box.H])
  useEffect(() => { const on = () => setBox({ W: innerWidth, H: innerHeight }); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])

  useEffect(() => {
    // Under the thick line goes the same line as the map draws it, hidden until the thick one fades. It's drawn now, while nothing moves.
    const done = () => { settled.current = true; if (g && scene) match(g, scene, LOOK) }
    const c = canvas.current, g = c?.getContext('2d'), over = top.current?.getContext('2d')
    if (!c || !g || !over || !scene) return done() // the maps never wait on a picture that can't be drawn
    const dpr = Math.min(devicePixelRatio || 1, 2)
    for (const x of [g, over]) { x.canvas.width = Math.round(box.W * dpr); x.canvas.height = Math.round(box.H * dpr); x.setTransform(dpr, 0, 0, dpr, 0, 0) }
    draw(g, scene, LOOK)
    if (still || settled.current) { run(over, scene, 0, 1, LOOK); return done() }
    let raf = 0, last = 0, at = 0, was = 0
    const since = performance.now()
    const step = (now: number) => {
      if (!up.current && now - since < 1200) { raf = requestAnimationFrame(step); return } // the map is loading, and nothing moves meanwhile
      at += last ? Math.min(34, now - last) : 0; last = now // a busy moment slows the line down, and never makes it jump
      const to = ease(Math.min(1, Math.max(0, (at - WAIT) / RUN)))
      run(over, scene, was, to, LOOK); was = to
      if (to < 1) raf = requestAnimationFrame(step); else done()
    }
    raf = requestAnimationFrame(step)
    // Somebody reached for it. The line is simply there, and the picture is theirs.
    finish.current = () => { if (settled.current) return; cancelAnimationFrame(raf); run(over, scene, was, 1, LOOK); was = 1; done() }
    return () => cancelAnimationFrame(raf)
  }, [scene, still])

  // The map has every line but the thick one. Once somebody asks for the map, the thick line fades to the one the map draws.
  const thin = state !== 'bad' && (waiting || leaving), up0 = liftOf(shape, box.H)
  useEffect(() => { if (thin) finish.current() }, [thin, scene])

  // ---- a hand on the picture. It follows straight away, and when the map is ready the map carries on under the same finger.
  const pose = poseOf(shape, box.H), eye = useRef<Eye>({ x: pose.x, z: pose.z, d: pose.d }), fingers = useRef(new Map<number, Finger>()), grab = useRef<{ x: number; z: number; apart: number } | null>(null), passed = useRef(0), frame = useRef(0)
  const went = useRef(0) // how long the map has had the picture
  const paint = () => {
    frame.current = 0
    const el = main.current; if (!el) return
    const going = passed.current > 0, tall = shape === 'tall'
    if (going) {
      const n = performance.now(); went.current += byHand ? n - passed.current : Math.min(34, n - passed.current); passed.current = n // on its own a busy moment slows it down, and never makes it jump
      eye.current = view() ?? eye.current; frame.current = requestAnimationFrame(paint)
    }
    const over = going ? ease(Math.min(1, went.current / (byHand ? TAKE * 0.37 : LIFT))) : 0 // how much of the way to the map's own faces
    // The ground goes wherever the map goes, so the one turns into the other in place.
    const mid = { x: box.W / 2, y: box.H / 2 }, g = going ? under(pose, eye.current, box.W, box.H, mid) : null, there = g && spot(g.x, g.z)
    const to = seenFrom(pose, eye.current, box.W, box.H, there ? there.y - mid.y : 0), low = to.spot({ x: box.W / 2, y: box.H - up0 }).y
    for (const e of el.querySelectorAll<HTMLElement>('.op-land, .op-lines, .op-ties')) e.style.transform = to.flat
    el.style.setProperty('--end', `${Math.min(35, Math.max(0, (1 - low / box.H) * 150)).toFixed(1)}%`) // the ground picture ends at the bottom of the screen, so that end goes soft when it comes into view
    if (!scene) return
    const now: Spot[] = scene.spots.slice(0), own = byHand || !going ? to.size : 1
    const seat = ([...people.current!.children] as HTMLElement[]).map((e) => {
      const i = Number(e.dataset.i), R = parseFloat(e.dataset.r!), a = scene.spots[i], b = to.spot(a), q = over ? where(rows![i][0]) : null
      const x = q ? b.x + (q.x - b.x) * over : b.x, y = q ? b.y + (q.y - b.y) * over : b.y
      const end = tall ? SMALL : q?.r ? (byHand ? q.r / R : Math.max(q.r / R, 0.7)) : own
      if (over) now[i] = to.from({ x, y })
      return { e, a, x, y, r: R, by: own + (end - own) * over, near: rows![i][2] < 3 }
    })
    // On the way there nobody covers anybody: if two of them come too close, everybody is a little smaller for that moment.
    let fit = 1
    if (tall && over) seat.forEach((p, i) => { for (const q of seat.slice(i + 1)) if (p.near && q.near) fit = Math.min(fit, Math.max(0, Math.hypot(p.x - q.x, p.y - q.y) - 1) / (p.r * p.by + q.r * q.by)) })
    for (const { e, a, x, y, by } of seat) e.style.transform = `translate(${(x - a.x).toFixed(1)}px,${(y - a.y).toFixed(1)}px) scale(${(by * fit).toFixed(3)})`
    if (over) for (const e of ties.current!.children as unknown as SVGElement[]) { e.setAttribute('d', tie(rows!, Number(e.dataset.i), now, shape, unit)); if (tall) e.style.strokeWidth = `${(Number(e.getAttribute('stroke-width')) * (1 - 0.5 * over)).toFixed(2)}px` } // their lines go with them
  }
  const look = (e: Eye) => { eye.current = e; frame.current ||= requestAnimationFrame(paint) }
  const middle = () => { const v = [...fingers.current.values()]; return { x: v.reduce((n, q) => n + q.x, 0) / v.length, y: v.reduce((n, q) => n + q.y, 0) / v.length, apart: v.length > 1 ? Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y) : 0 } }
  const regrab = () => { if (!fingers.current.size) { grab.current = null; return } const m = middle(); grab.current = { ...under(pose, eye.current, box.W, box.H, m), apart: m.apart } }
  const canReach = (e: Event) => state !== 'bad' && !leaving && !passed.current && !(e.target as HTMLElement).closest('.op-title, .op-find')
  // It's the map's own first second, so reaching for the map starts it too. Nobody has to find the button, and nothing flies off.
  const reach = () => { setByHand(true); finish.current(); onStart(true) }
  const down = (e: PointerEvent) => {
    if (e.button || !canReach(e)) return
    try { main.current!.setPointerCapture(e.pointerId) } catch { /* it's already gone */ }
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType, first: e.isPrimary, far: 0 }); regrab(); reach()
  }
  const move = (e: PointerEvent) => {
    const q = fingers.current.get(e.pointerId); if (!q || !grab.current) return
    q.far += Math.hypot(e.clientX - q.x, e.clientY - q.y); q.x = e.clientX; q.y = e.clientY
    if (q.far < 1) return
    setHeld(true)
    const m = middle(), g = grab.current, by = g.apart && m.apart ? g.apart / Math.max(20, m.apart) : 1
    look(hold(pose, by === 1 ? eye.current : { ...eye.current, d: Math.min(pose.d, Math.max(pose.d * 0.55, eye.current.d * by)) }, box.W, box.H, g, m)); g.apart = m.apart
  }
  const lift = (e: PointerEvent) => { if (fingers.current.delete(e.pointerId)) regrab() }
  const wheel = (e: WheelEvent) => {
    if (leaving || passed.current) { if (byHand) sky()?.dispatchEvent(new WheelEvent('wheel', e)); return } // one long scroll stays with whatever was under it when it began
    if (!canReach(e)) return
    e.preventDefault(); reach(); setHeld(true)
    const dy = Math.min(140, Math.max(-140, e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1))) * (e.ctrlKey ? 4 : 1)
    look(closer(pose, eye.current, box.W, box.H, Math.exp(dy * 0.00165), { x: e.clientX, y: e.clientY }))
  }
  const given = useRef<HTMLElement | null>(null), sky = () => given.current
  hand.current = {
    eye: () => eye.current,
    middle: () => under(pose, eye.current, box.W, box.H, { x: box.W / 2, y: box.H / 2 }),
    pass: (to) => {
      const was = new Map([...fingers.current].map(([id, q]) => [id, { x: q.x, y: q.y }]))
      return () => {
        passed.current = performance.now(); given.current = to
        const now = [...fingers.current].filter(([id]) => was.has(id)); fingers.current.clear(); grab.current = null
        for (const [id, q] of now) {
          const say = (type: string, x: number, y: number) => to.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: q.type, isPrimary: q.first, clientX: x, clientY: y, button: type === 'pointerdown' ? 0 : -1, buttons: 1, bubbles: true, cancelable: true }))
          const a = was.get(id)!
          say('pointerdown', a.x, a.y)
          // There and back, so the map knows this is a drag. Lifting this finger never opens whoever happens to be under it.
          if (now.length === 1) { say('pointermove', a.x + 4, a.y); say('pointermove', a.x, a.y) }
          if (q.x !== a.x || q.y !== a.y) say('pointermove', q.x, q.y)
        }
        paint()
      }
    },
  }
  useEffect(() => () => { cancelAnimationFrame(frame.current); hand.current = null }, [])
  // The map couldn't open, so the picture and the ways in come back.
  useEffect(() => { if (state === 'bad' && held) { fingers.current.clear(); grab.current = null; setHeld(false); look({ x: pose.x, z: pose.z, d: pose.d }) } }, [state, held])
  useEffect(() => { if (held) paint() }, [scene])

  // The name goes to the corner where it stays in every view, as soon as somebody sets off.
  const cloth = useRef<HTMLHeadingElement>(null), corner = useRef<HTMLElement>(null), off = held || leaving
  useLayoutEffect(() => {
    const e = cloth.current?.firstElementChild as HTMLElement | undefined; if (!off || !e) return
    const r = e.getBoundingClientRect(), { left: x, top: y, width: w } = corner.current!.getBoundingClientRect()
    const plain = e.classList.contains('is-set') ? 1 / 1.0204 : 1 // a name set in type has no map edge beside it
    const go = e.animate([{ transform: 'none' }, { transform: `translate(${x - r.left}px,${y - r.top}px) scale(${(w * plain) / r.width})` }], { duration: still ? 0 : byHand ? 220 : 460, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' })
    return () => go.cancel()
  }, [off])

  // Start here: the same move with nobody holding the map.
  useEffect(() => { if (leaving && !byHand && !still && !passed.current) { passed.current = performance.now(); paint() } }, [leaving])

  // Faces for the closest family, and for the two who left Norway. Somebody nobody knows isn't in the picture at all.
  const seats = !rows || !scene ? [] : rows.flatMap((r, i) => {
    const p = f.get(r[0]), crossed = !!(r[6] & FACE), beside = !!(r[6] & BESIDE)
    if (!p || !(r[2] <= 2 || crossed)) return []
    const face = faceOf(p)?.face
    if ((crossed || beside) && !face) return []
    // Everybody goes by their own name, never by what they are to somebody, the one the tree starts from too, since the whole family opens this.
    const name = firstName(p)
    // On a computer, whoever stands at either end of a row has their name on the outside. On a phone only a brother or sister does, where there's room.
    const row = rows.filter((q) => q[2] === r[2]).map((q) => q[3]), last = r[3] === Math.max(...row)
    const end = r[2] > 2 ? '' : shape === 'tall' ? (beside && !r[2] && last ? ' right' : '') : r[3] === Math.min(...row) ? ' left' : last ? ' right' : ''
    return [{ i, end, last: crossed && !rows.some((q, j) => j !== i && q[6] & FACE && q[3] > r[3]), name, kind: beside ? 'beside' : `g${Math.min(r[2], 3)}`, src: face?.[Math.min(1, face.length - 1)].src, r: Math.round(SIZE[shape][beside ? 4 : Math.min(r[2], 3)] * unit) }]
  })
  const besides = !rows || !scene ? [] : seats.filter((s) => s.kind === 'beside')
  const near = !rows || !scene ? [] : scene.lines.filter((l) => l.near)
  return (
    <main ref={main} onWheel={wheel} onPointerDown={down} onPointerMove={move} onPointerUp={lift} onPointerCancel={lift} class={`opening dw${leaving ? ' leaving' : ''}${byHand ? ' by-hand' : ''}${held ? ' held' : ''}${thin ? ' thin' : ''}`} id="main" data-shape={shape}>
      <div class="op-ground" aria-hidden="true">
        <div class="op-land">
        {plate && <img src={plate} alt="" fetchpriority="high" ref={arrive} class={up0 > 1 ? 'high' : ''} style={{ top: `${-up0}px` }} />}
        {YEARS.map((y) => <div key={y} class="op-year" style={{ top: `${yearAt(shape, box.W, box.H, y)}px` }}><span>{y}</span></div>)}
        </div>
      </div>
      <canvas ref={canvas} class="op-lines" aria-hidden="true" />
      {/* The closest family's lines, apart from the rest so they can travel with the faces. */}
      <svg ref={ties} class="op-ties" aria-hidden="true">
        {besides.map((s) => <path key={s.i} data-i={s.i} d={tie(rows!, s.i, scene!.spots, shape, unit)} stroke-width={1.5 * scene!.scale} />)}
        {['edge', ''].map((c) => near.map((l) => (c && l.story ? null : <path key={c + l.row} class={l.story ? 'story' : c} data-i={l.row} d={tie(rows!, l.row, scene!.spots, shape, unit)} stroke-width={l.story ? l.w * 0.7 : (thin ? l.full : l.w) + (c ? 2.4 * scene!.scale : 0)} />)))}
      </svg>
      <canvas ref={top} class="op-lines op-run" aria-hidden="true" />
      <div class="op-haze" aria-hidden="true" />
      <div ref={people} class="op-people" style={{ '--name': `${nameOf(shape, unit)}px` }} aria-hidden="true">
        {seats.map((s) => <div key={s.i} data-i={s.i} data-r={s.r} style={{ left: `${scene!.spots[s.i].x}px`, top: `${scene!.spots[s.i].y}px`, '--r': `${s.r}px`, '--low': `${yearAt(shape, box.W, box.H, 1900) - scene!.spots[s.i].y}px` }} class={`op-seat ${s.kind}${s.last ? ' last' : ''}${s.end}`}>{s.src && <i class={`dw-round${s.r < 25 ? ' is-plain' : ''}`}><img src={s.src} alt="" /></i>}{s.name && <span class="dw-name">{s.name}</span>}</div>)}
      </div>
      <div class="op-title" inert={held || undefined}>
        <h1 ref={cloth} aria-label={f.site.title}><Case title={f.site.title} /></h1>
        {state === 'bad'
          ? <div role="alert"><p class="dw-story">{WORDS.bad}</p><div class="op-ways two"><button class="op-start dw-glass" onClick={onRetry}>{WORDS.again}</button><button class="op-start dw-glass" onClick={onList}>{WORDS.list}</button></div></div>
          : <><p class="dw-story">{WORDS.line}</p><div class="op-ways"><button class={`op-start dw-glass${waiting ? ' waiting' : ''}`} aria-busy={waiting} onClick={() => { setByHand(false); finish.current(); onStart() }}>{WORDS.start}</button></div></>}
        {f.site.madeUp && <p class="dw-small">The Merrows are a made-up family.</p>}
      </div>
      <i ref={corner} class="op-corner" aria-hidden="true" />
      {!framed && <button class="op-find dw-glass dw-find" onClick={onFind}><Icon name="find" />{WORDS.find}</button>}
    </main>
  )
}
