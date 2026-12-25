import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { fetchMade, NONE, type Made } from './made.ts'
import { Open } from './open.tsx'
import { gather, hasBoth, isRecord, named, only, sideOf, SORTS, type Piece, type Sort } from './pieces.ts'
import { Wall } from './wall.tsx'
import './artifacts.css'

/** How many of the screen's dots make a pixel, up to 2, and again when the window moves to another screen. */
function useDense() {
  const [n, set] = useState(() => devicePixelRatio)
  useEffect(() => { const m = matchMedia(`(resolution: ${n}dppx)`), f = () => set(devicePixelRatio); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [n])
  return Math.min(2, Math.max(1, n))
}

/** Every photo and record the family has, on one wall. The address is #/artifacts, then photos or records, then a picture's id when one is open. */
export default function Artifacts({ f, path, setPath, person, openPerson, small, still, base, lit, setSheet, heading }: ViewProps) {
  const dense = useDense(), all = useMemo(() => gather(f, dense), [f, dense])
  const picked = path[0] === 'photos' || path[0] === 'records' ? path[0] : null, id = path[picked ? 1 : 0], found = id ? named(all, id) : -1
  // A phone always shows one or the other, and the frame has the choice between them. With only one of them there's no choice to draw.
  const both = hasBoth(all), sort = sideOf(all, picked ?? (small ? 'photos' : 'all')), pieces = useMemo(() => only(all, sort), [all, sort])
  const [read, setMade] = useState<Made | null>(base ? null : NONE), made = read ?? NONE
  useEffect(() => { if (!base) return; let gone = false; fetchMade(base).then((m) => { if (!gone) setMade(m) }); return () => { gone = true } }, [base])

  const one = found < 0 ? null : all[found]
  // It stays a moment after it's closed, on its way back to its place on the wall.
  const [last, setLast] = useState<Piece | null>(one)
  if (one && last !== one) setLast(one)
  const shown = one ?? last
  const list = useMemo(() => (shown && !pieces.includes(shown) ? only(all, isRecord(shown.pic) ? 'records' : 'photos') : pieces), [all, pieces, shown])

  // On a phone it's a sheet, so the name and the two choices dim with the wall behind it.
  useEffect(() => { setSheet(!!one) }, [!!one])

  const pre = picked ? [picked] : [], stepped = useRef(false), closing = useRef(false), shut = useRef(-1e9)
  // A second quick press on Close lands on whatever hangs under it, and isn't meant for that.
  const open = (x: string) => { if (performance.now() - shut.current < 350) return; stepped.current = true; setPath([...pre, x]) }
  const close = () => { shut.current = performance.now(); if (stepped.current) { stepped.current = false; closing.current = true; history.back() } else setPath(pre, 'replace') }
  // A step back that only came to another picture hasn't closed it yet.
  useEffect(() => { if (!closing.current) return; closing.current = false; if (id) setPath(pre, 'replace') }, [id])

  const was = useRef(sort), top = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => { if (was.current !== sort) { was.current = sort; top.current?.closest('.view-in')?.scrollTo(0, 0) } }, [sort])
  const title = (e: HTMLHeadingElement | null) => { top.current = e; if (typeof heading === 'function') heading(e); else if (heading) heading.current = e }

  return (
    <div class="dw" data-one-side={both ? undefined : ''}>
      <h1 ref={title} tabIndex={-1}>Artifacts</h1>
      {!small && !person && both && <Choices sort={sort} inert={!!shown} onPick={(s) => setPath(s === 'all' ? [] : [s], 'replace')} />}
      <Wall all={all} pieces={pieces} sort={sort} small={small} made={read} hidden={shown?.id ?? null} inert={!!one} lit={lit} years={!person} onOpen={open} />
      {shown && <Open f={f} list={list} x={shown} made={made} base={base} small={small} still={still} under={!!person} leaving={!one}
        onGo={(x) => setPath([...pre, x], 'replace', person ? null : undefined)} onClose={close} onGone={() => setLast(null)} openPerson={openPerson} />}
    </div>
  )
}

function Choices({ sort, inert, onPick }: { sort: Sort; inert: boolean; onPick(s: Sort): void }) {
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const put = () => { const b = bar.current?.querySelector<HTMLElement>('[aria-pressed="true"]'); if (b) { bar.current!.style.setProperty('--x', `${b.offsetLeft}px`); bar.current!.style.setProperty('--w', `${b.offsetWidth}px`) } }
    put(); const o = new ResizeObserver(put); o.observe(bar.current!); return () => o.disconnect()
  }, [sort])
  return <div class="ar-choices dw-glass dw-bar is-choice" role="group" aria-label="Show" ref={bar} inert={inert || undefined}><span class="dw-lens" aria-hidden="true" />{SORTS.map((s) => <button key={s.id} aria-pressed={s.id === sort} onClick={() => s.id !== sort && onPick(s.id)}>{s.label}</button>)}</div>
}
