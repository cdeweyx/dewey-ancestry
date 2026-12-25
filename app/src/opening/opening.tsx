import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { faceOf } from '../ui/bits.tsx'
import { Wordmark } from '../ui/wordmark.tsx'
import { build, draw, GAP, POSE, project, SEA, spot } from './scene.ts'
import type { Row } from './scene.ts'
import '../styles/opening.css'

const WORDS = { line: 'Everyone we’ve found so far.', start: 'Start here', find: 'Find someone', all: 'Everyone' }
const LOOK = { line: '#a82e1c', edge: 'rgb(250 251 250 / .86)', shade: 'rgb(22 33 31 / .2)' }
// The tree grows, holds long enough to be read, then everyone goes to where they lived.
const GROW = 520, HOLD = 1500, GO = 1700
// Where the picture comes to rest: everyone over the places they lived, or still in the tree. Not settled yet, so both work.
const REST = new URLSearchParams(location.search).get('rest') === 'tree' ? 'tree' : 'map'
const END = REST === 'map' ? HOLD + GO : GROW
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const YEARS = [1900, 1800, 1700, 1600]

export interface OpeningProps { f: Family; state: 'loading' | 'ok' | 'bad'; still: boolean; waiting: boolean; leaving: boolean; onStart(): void; onFind(): void; onList(): void; onSettled(): void }

export function Opening({ f, state, still, waiting, leaving, onStart, onFind, onList, onSettled }: OpeningProps) {
  const [box, setBox] = useState({ W: innerWidth, H: innerHeight })
  const canvas = useRef<HTMLCanvasElement>(null), people = useRef<HTMLDivElement>(null), ground = useRef<HTMLDivElement>(null)
  const shape = box.W / box.H < 1 ? 'tall' : 'wide'
  const rows = f.site.tree?.[shape] as Row[] | undefined
  const plate = f.site.tree?.ground?.[shape]
  const scene = useMemo(() => (rows ? build(rows, shape, box.W, box.H) : null), [rows, shape, box.W, box.H])
  const clock = useRef(0), settled = useRef(false)
  useEffect(() => { const on = () => setBox({ W: innerWidth, H: innerHeight }); addEventListener('resize', on); return () => removeEventListener('resize', on) }, [])

  useEffect(() => {
    const c = canvas.current, g = c?.getContext('2d')
    if (!c || !g || !scene) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    c.width = Math.round(box.W * dpr); c.height = Math.round(box.H * dpr)
    const seats = [...people.current!.children] as HTMLElement[]
    const frame = (t: number) => {
      const m = REST === 'map' ? ease(Math.min(1, Math.max(0, (t - HOLD) / GO))) : 0, out = Math.min(1, t / GROW)
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, box.W, box.H); draw(g, scene, m, 1 - (1 - out) ** 2, LOOK)
      for (const e of seats) { const i = Number(e.dataset.i), p = spot(scene, i, m); e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; e.style.opacity = String(Math.min(1, Math.max(0, out * 6 - Number(e.dataset.g)))) }
      ground.current!.style.setProperty('--m', m.toFixed(3))
      people.current!.style.setProperty('--n', Math.max(0, 1 - 5 * Math.min(m, 1 - m)).toFixed(3)) // names step out while people move, so they never pile up
    }
    if (still || settled.current) { frame(END); if (!settled.current) { settled.current = true; onSettled() } return }
    let raf = 0, last = 0
    const step = (now: number) => {
      // A busy moment slows the picture down. It never makes it jump.
      clock.current += last ? Math.min(34, now - last) : 0; last = now
      frame(Math.min(END, clock.current))
      if (clock.current < END) raf = requestAnimationFrame(step)
      else { settled.current = true; onSettled() }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [scene, still])

  // Faces for the closest family, and for the ones who crossed the ocean.
  const seats = (rows ?? []).flatMap((r, i) => {
    const p = f.get(r[0]), gap = !!(r[8] & GAP), crossed = !!(r[8] & SEA) && r[2] <= 5
    if (!(r[2] <= 2 || crossed)) return []
    const face = p && faceOf(p)?.face
    if (crossed && !face) return []
    const src = face?.[Math.min(1, face.length - 1)].src
    const right = i > 0 && r[5] > rows![r[1]][5]
    const name = gap ? (right ? 'Grandmother' : 'Grandfather') : r[2] > 2 ? '' : (r[2] === 0 ? p?.ownName?.split(' ')[0] : null) ?? (p?.name.known ? p.name.first || p.name.short : p?.relation ?? '')
    const said = shape === 'wide' && !gap && r[2] > 0 && r[2] < 3 ? p?.relation ?? '' : ''
    return [{ i, g: r[2], src, name, said, gap, right }]
  })
  const pose = POSE[shape]
  return (
    <main class={`opening d-paper${leaving ? ' leaving' : ''}`} id="main" data-shape={shape}>
      <div ref={ground} class="op-ground" aria-hidden="true">
        {plate && <img src={plate} alt="" decoding="async" />}
        {YEARS.map((y) => { const at = project(pose, box.W, box.H, 0, (2010 - y) * 0.1165, 0.03); return <div key={y} class="op-year" style={{ top: `${at.y}px` }}><span>{y}</span></div> })}
      </div>
      <canvas ref={canvas} class="op-lines" aria-hidden="true" />
      <div ref={people} class="op-people" aria-hidden="true">
        {seats.map((s) => <div key={s.i} data-i={s.i} data-g={s.g} class={`op-seat g${Math.min(s.g, 3)}${s.right ? ' right' : ''}${s.src ? '' : ' plain'}${s.gap ? ' gap' : ''}`}>{s.src && <img src={s.src} alt="" />}{s.name && <span class="d-name">{s.name}{s.said && <small>{s.said}</small>}</span>}</div>)}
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
