import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { faceOf } from '../ui/bits.tsx'
import { Wordmark } from '../ui/wordmark.tsx'
import { BESIDE, build, draw, FACE, GAP, run, tie, unitOf, yearAt } from './scene.ts'
import type { Row, Spot } from './scene.ts'
import '../styles/opening.css'

const WORDS = { line: 'Everyone we’ve found so far.', start: 'Start here', find: 'Find someone', all: 'Everyone' }
const LOOK = { line: '#a82e1c', edge: '#fafbfa' }
// Everyone is there from the first frame. Then one line thickens, back through the family and over the ocean, and the picture is still.
const WAIT = 100, RUN = 900
/** How long Start here takes to hand over: the ground gives way to the map, and the closest family glides to where the map has them. */
export const HAND = 900
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const YEARS = [1900, 1800, 1700, 1600]

/** How big a face is, half across: You, parents, grandparents, the ones who crossed, and a brother or sister. */
const SIZE = { wide: [44, 40, 35, 27, 29], tall: [24, 22, 20, 15, 17] }

export interface OpeningProps { f: Family; state: 'loading' | 'ok' | 'bad'; still: boolean; waiting: boolean; leaving: boolean; /** Where the map has somebody's face right now, on the screen */ where(id: string, below: string): (Spot & { r: number }) | null; /** With `stay`, the map takes over right where it is */ onStart(stay?: boolean): void; onFind(): void; onList(): void; onSettled(): void }

export function Opening({ f, state, still, waiting, leaving, where, onStart, onFind, onList, onSettled }: OpeningProps) {
  const [box, setBox] = useState({ W: innerWidth, H: innerHeight })
  const canvas = useRef<HTMLCanvasElement>(null), people = useRef<HTMLDivElement>(null), ties = useRef<SVGSVGElement>(null), settled = useRef(false)
  const shape = box.W / box.H < 1 ? 'tall' : 'wide'
  const rows = f.site.tree?.[shape] as Row[] | undefined
  const plate = f.site.tree?.ground?.[shape], unit = unitOf(shape, box.W, box.H)
  const scene = useMemo(() => (rows ? build(rows, shape, box.W, box.H) : null), [rows, shape, box.W, box.H])
  useEffect(() => { const on = () => setBox({ W: innerWidth, H: innerHeight }); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])

  useEffect(() => {
    const done = () => { if (!settled.current) { settled.current = true; onSettled() } }
    const c = canvas.current, g = c?.getContext('2d')
    if (!c || !g || !scene) return done() // the maps never wait on a picture that can't be drawn
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = Math.round(box.W * dpr); c.height = Math.round(box.H * dpr)
    g.setTransform(dpr, 0, 0, dpr, 0, 0); draw(g, scene, LOOK)
    if (still || settled.current) { run(g, scene, 0, 1, LOOK); return done() }
    let raf = 0, last = 0, at = 0, was = 0
    const step = (now: number) => {
      at += last ? Math.min(34, now - last) : 0; last = now // a busy moment slows the line down, and never makes it jump
      const to = ease(Math.min(1, Math.max(0, (at - WAIT) / RUN)))
      run(g, scene, was, to, LOOK); was = to
      if (to < 1) raf = requestAnimationFrame(step); else done()
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [scene, still])

  // Start here: the closest family glides from its place here to its place on the moving map, and the lines between them follow.
  useEffect(() => {
    const c = canvas.current, g = c?.getContext('2d'), box_ = people.current, svg = ties.current
    if (!leaving || still || !g || !scene || !rows || !box_ || !svg) return
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c!.width, c!.height); g.restore()
    draw(g, scene, LOOK, true)
    const { far, rows: trail } = scene.run, close = trail.filter((i) => rows[i][2] < 3).length - 1
    if (far.length) run(g, scene, far[close * 24] / far.at(-1)!, 1, LOOK)
    const seat = new Map([...box_.children].map((e) => [Number((e as HTMLElement).dataset.i), e as HTMLElement])), now = scene.spots.slice(0)
    const path = [...svg.querySelectorAll('path')].map((e) => [Number(e.dataset.i), e] as const), at = new Float32Array(50)
    let raf = 0, last = 0, t = 0
    const step = (n: number) => {
      t += last ? Math.min(34, n - last) : 0; last = n
      const m = ease(Math.min(1, t / (HAND * 0.8)))
      for (const [i, e] of seat) {
        const from = scene.spots[i], to = where(rows[i][0], rows[rows[i][1]]?.[0] ?? '')
        const R = parseFloat(e.dataset.r!), x = to ? from.x + (to.x - from.x) * m : from.x, y = to ? from.y + (to.y - from.y) * m : from.y
        now[i] = { x, y }; e.style.transform = `translate(${(x - from.x).toFixed(1)}px,${(y - from.y).toFixed(1)}px) scale(${(to?.r ? 1 + (to.r / R - 1) * m : 1).toFixed(3)})`
      }
      for (const [i, e] of path) e.setAttribute('d', tie(rows, i, now, shape, unit, at))
      if (t < HAND) raf = requestAnimationFrame(step)
    }
    step(performance.now())
    return () => cancelAnimationFrame(raf)
  }, [leaving])

  // Faces for the closest family, and for the two who left Norway.
  const seats = !rows || !scene ? [] : rows.flatMap((r, i) => {
    const p = f.get(r[0]), gap = !!(r[6] & GAP), crossed = !!(r[6] & FACE), beside = !!(r[6] & BESIDE)
    if (!(r[2] <= 2 || crossed)) return []
    const face = p && faceOf(p)?.face
    if ((crossed || beside) && !face) return []
    const right = i > 0 && r[3] > rows[r[1]][3]
    const name = gap ? (right ? 'Grandmother' : 'Grandfather') : (r[2] === 0 && !beside ? p?.ownName?.split(' ')[0] : null) ?? (p?.name.known ? p.name.first || p.name.short : p?.relation ?? '')
    // On a computer, whoever stands at either end of a row has their name on the outside. A phone has no room there.
    const row = rows.filter((q) => q[2] === r[2]).map((q) => q[3]), end = shape === 'tall' || gap || r[2] > 2 ? '' : r[3] === Math.min(...row) ? ' left' : r[3] === Math.max(...row) ? ' right' : ''
    return [{ i, end, last: crossed && !rows.some((q, j) => j !== i && q[6] & FACE && q[3] > r[3]), name, gap, kind: beside ? 'beside' : `g${Math.min(r[2], 3)}`, src: face?.[Math.min(1, face.length - 1)].src, word: beside ? p!.relation.split(',')[0] : '', r: Math.round(SIZE[shape][beside ? 4 : Math.min(r[2], 3)] * unit) }]
  })
  const besides = !rows || !scene ? [] : seats.filter((s) => s.kind === 'beside')
  const near = !rows || !scene ? [] : scene.lines.filter((l) => l.near)
  // It's the map's own first second, so reaching for the map starts it too. Nobody has to find the button, and the view doesn't move.
  const reach = (e: Event) => { if (state !== 'bad' && !waiting && !leaving && !(e.target as HTMLElement).closest('.op-title')) onStart(true) }
  return (
    <main onWheel={reach} onPointerDown={reach} class={`opening d-paper${leaving ? ' leaving' : ''}`} id="main" data-shape={shape}>
      <div class="op-ground" aria-hidden="true">
        {plate && <img src={plate} alt="" fetchpriority="high" />}
        {YEARS.map((y) => <div key={y} class="op-year" style={{ top: `${yearAt(shape, box.W, box.H, y)}px` }}><span>{y}</span></div>)}
      </div>
      <canvas ref={canvas} class="op-lines" aria-hidden="true" />
      {/* A brother or sister's line. The rest of the closest family's lines join them here once the picture starts to move. */}
      <svg ref={ties} class="op-ties" aria-hidden="true">
        {besides.map((s) => <path key={s.i} data-i={s.i} d={tie(rows!, s.i, scene!.spots, shape, unit)} stroke-width={1.5 * scene!.scale} />)}
        {leaving && !still && ['edge', ''].map((c) => near.map((l) => <path key={c + l.row} class={c} data-i={l.row} d={tie(rows!, l.row, scene!.spots, shape, unit)} stroke-width={(scene!.run.rows.includes(l.row) ? 6 * scene!.scale : l.w) + (c ? 2.4 * scene!.scale : 0)} />))}
      </svg>
      <div ref={people} class="op-people" aria-hidden="true">
        {seats.map((s) => <div key={s.i} data-i={s.i} data-r={s.r} style={{ left: `${scene!.spots[s.i].x}px`, top: `${scene!.spots[s.i].y}px`, '--r': `${s.r}px` }} class={`op-seat ${s.kind}${s.last ? ' last' : ''}${s.end}${s.gap ? ' gap' : ''}`}>{s.src && <img src={s.src} alt="" />}{s.name && <span class="d-name">{s.name}{s.word && <small>{s.word}</small>}</span>}</div>)}
      </div>
      <div class="op-title">
        <h1><Wordmark title={f.site.title} /></h1>
        <p class="d-read">{WORDS.line}</p>
        <div class="op-ways">
          <button class={`d-btn d-onmap${waiting ? ' waiting' : ''}`} aria-busy={waiting} onClick={() => (state === 'bad' ? onList() : onStart())}>{WORDS.start}</button>
          <button class="d-text d-onmap" onClick={onFind}><span>{WORDS.find}</span></button>
          <button class="d-text d-onmap" onClick={onList}><span>{WORDS.all}</span></button>
        </div>
        {f.site.madeUp && <p class="d-small">The Merrows are a made-up family.</p>}
      </div>
    </main>
  )
}
