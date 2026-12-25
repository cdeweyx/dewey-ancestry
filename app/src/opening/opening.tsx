import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { faceOf } from '../ui/bits.tsx'
import { Wordmark } from '../ui/wordmark.tsx'
import { build, draw, GAP, run, SEA, yearAt } from './scene.ts'
import type { Row } from './scene.ts'
import '../styles/opening.css'

const WORDS = { line: 'Everyone we’ve found so far.', start: 'Start here', find: 'Find someone', all: 'Everyone' }
const LOOK = { line: '#a82e1c', edge: '#fafbfa' }
// Everyone is there from the first frame. Then one line runs back through the family and over the ocean, and the picture is still.
const WAIT = 100, RUN = 900
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
const YEARS = [1900, 1800, 1700, 1600]

export interface OpeningProps { f: Family; state: 'loading' | 'ok' | 'bad'; still: boolean; waiting: boolean; leaving: boolean; onStart(): void; onFind(): void; onList(): void; onSettled(): void }

export function Opening({ f, state, still, waiting, leaving, onStart, onFind, onList, onSettled }: OpeningProps) {
  const [box, setBox] = useState({ W: innerWidth, H: innerHeight })
  const canvas = useRef<HTMLCanvasElement>(null), settled = useRef(false)
  const shape = box.W / box.H < 1 ? 'tall' : 'wide'
  const rows = f.site.tree?.[shape] as Row[] | undefined
  const plate = f.site.tree?.ground?.[shape]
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

  // Faces for the closest family, and for the ones who crossed the ocean. A phone has room for the one the line runs to.
  const seats = (rows ?? []).flatMap((r, i) => {
    const p = f.get(r[0]), gap = !!(r[6] & GAP), crossed = !!(r[6] & SEA) && r[2] <= 5 && (shape === 'wide' || scene!.run.rows.includes(i))
    if (!(r[2] <= 2 || crossed)) return []
    const face = p && faceOf(p)?.face
    if (crossed && !face) return []
    const right = i > 0 && r[3] > rows![r[1]][3]
    const name = gap ? (right ? 'Grandmother' : 'Grandfather') : r[2] > 2 ? '' : (r[2] === 0 ? p?.ownName?.split(' ')[0] : null) ?? (p?.name.known ? p.name.first || p.name.short : p?.relation ?? '')
    return [{ i, g: r[2], right, src: face?.[Math.min(1, face.length - 1)].src, name, gap }]
  })
  return (
    <main class={`opening d-paper${leaving ? ' leaving' : ''}`} id="main" data-shape={shape}>
      <div class="op-ground" aria-hidden="true">
        {plate && <img src={plate} alt="" fetchpriority="high" />}
        {YEARS.map((y) => <div key={y} class="op-year" style={{ top: `${yearAt(shape, box.W, box.H, y)}px` }}><span>{y}</span></div>)}
      </div>
      <canvas ref={canvas} class="op-lines" aria-hidden="true" />
      <div class="op-people" aria-hidden="true">
        {seats.map((s) => <div key={s.i} style={{ left: `${scene!.spots[s.i].x}px`, top: `${scene!.spots[s.i].y}px` }} class={`op-seat g${Math.min(s.g, 3)}${s.right ? ' right' : ''}${s.gap ? ' gap' : ''}`}>{s.src && <img src={s.src} alt="" />}{s.name && <span class="d-name">{s.name}</span>}</div>)}
      </div>
      <div class="op-title">
        <h1><Wordmark title={f.site.title} /></h1>
        <p class="d-read">{WORDS.line}</p>
        <div class="op-ways">
          <button class={`d-btn d-onmap${waiting ? ' waiting' : ''}`} aria-busy={waiting} onClick={state === 'bad' ? onList : onStart}>{WORDS.start}</button>
          <button class="d-text d-onmap" onClick={onFind}><span>{WORDS.find}</span></button>
          <button class="d-text d-onmap" onClick={onList}><span>{WORDS.all}</span></button>
        </div>
        {f.site.madeUp && <p class="d-small">The Merrows are a made-up family.</p>}
      </div>
    </main>
  )
}
