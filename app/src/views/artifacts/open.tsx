import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { kinWord, nameFor, type Family } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import { Icon } from '../../ui/icons.tsx'
import { altFor, Face, faceOf, tidy, trapTab } from '../../ui/bits.tsx'
import { ARRIVE, CALM, LEAVE, settle, STILL, type Moving } from '../../motion.ts'
import { EDGE } from './look.ts'
import { pageOf, startOf, type Made } from './made.ts'
import type { Piece } from './pieces.ts'
import { Stage, type Box, type StageHandle } from './stage.tsx'
import { sharpest } from './wall.tsx'

interface Props {
  f: Family; list: Piece[]; x: Piece; made: Made; base: string | null; small: boolean; still: boolean
  /** Somebody's page is open over it, so the keys belong to that */
  under: boolean
  /** Closed, and on its way back to the wall */
  leaving: boolean
  onGo(id: string): void; onClose(): void; onGone(): void; openPerson(id: string): void
}
/** Where a picture hangs on the wall now: the whole picture's place on the screen, even when only a part of it shows. */
function onWall(root: Element, x: Piece, bring = false): Box | null {
  const at = root.closest('.v-artifacts')?.querySelector<HTMLElement>(`.wall [data-id="${CSS.escape(x.id)}"] .dw-print`); if (!at) return null
  let r = at.getBoundingClientRect()
  if (bring && (r.bottom < 80 || r.top > innerHeight - 80)) { at.scrollIntoView({ block: 'center' }); r = at.getBoundingClientRect() }
  if (r.bottom < 0 || r.top > innerHeight || !r.width) return null
  const h = r.height - 2 * EDGE
  return { x: r.left + EDGE - Number(at.dataset.off ?? 0), y: r.top + EDGE, w: h * x.shape, h }
}

/** One picture, grown out of its place on the wall, with what it is and who's in it. */
export function Open({ f, list, x, made, base, small, still, under, leaving, onGo, onClose, onGone, openPerson }: Props) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<StageHandle>(null), ink = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), dim = useRef<HTMLDivElement>(null)
  const [whole, setWhole] = useState(false), page = base ? pageOf(made, x) : null
  // On a phone a strip is a window that slides along the ink. Everything else, and every whole page, is on the stage.
  const slides = small && x.strip && !whole
  const beside = !small && (!x.strip || whole)
  const n = list.indexOf(x), next = list[n + 1], prev = n > 0 ? list[n - 1] : undefined

  // Where the picture was on the screen before it changed places, so the change starts there.
  const from = useRef<Box | null>(null), way = useRef<{ dir: number; at: number | null } | null>(null)
  const nowAt = (): Box | null => { if (!slides) return stage.current?.where() ?? null; const e = ink.current?.querySelector('img'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
  const turn = (on: boolean) => { from.current = nowAt(); setWhole(on) }
  /** Another one takes its place. `at` is how far a finger had already carried it. */
  const go = (dir: number, at: number | null = null) => { const y = dir > 0 ? next : prev; if (!y || leaving) return false; way.current = { dir, at }; setWhole(false); onGo(y.id); return true }

  // Growing out of the wall, and going back to it. A strip on a phone goes as a window, since only a part of it shows at both ends.
  const flight = useRef<Moving[]>([])
  const fly = (a: DOMRect | null, b: DOMRect | null, end: () => void) => {
    flight.current.forEach((m) => m.stop()); flight.current = []
    const win = root.current?.querySelector<HTMLElement>('.flying'), pic = win?.querySelector('img')
    if (!a || !b || !win || !pic) return end()
    const s0 = startOf(made, x), share = (r: DOMRect) => { const w = r.height * x.shape; return Math.min(Math.max(0, s0 * w - 8), Math.max(0, w - r.width)) / w * 1000 }
    win.style.display = 'block'
    flight.current = [
      settle(win, [a.left, a.top, a.width, a.height], [b.left, b.top, b.width, b.height], [], ([l, t, w, h]) => ({ left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` }), () => { win.style.display = 'none'; flight.current = []; end() }, 14),
      settle(pic, [share(a)], [share(b)], [], ([s]) => ({ transform: `translateX(${-s / 10}%)` }), undefined, 14),
    ]
    Object.assign(win.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` }); pic.style.transform = `translateX(${-share(b) / 10}%)`
  }
  const windowOnWall = (bring = false) => { const b = onWall(root.current!, x, bring), at = b && root.current!.closest('.v-artifacts')!.querySelector(`.wall [data-id="${CSS.escape(x.id)}"] .glass-in`); return at?.getBoundingClientRect() ?? null }

  const first = useRef(true)
  useLayoutEffect(() => {
    if (leaving) return
    if (first.current) {
      first.current = false
      dim.current?.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE })
      if (still) { root.current!.querySelector('.show')?.animate({ opacity: [0, 1] }, STILL); return }
      if (slides) { const e = ink.current!, a = windowOnWall(); if (a) { e.style.visibility = 'hidden'; fly(a, e.getBoundingClientRect(), () => { e.style.visibility = '' }) } } else stage.current?.comeFrom(onWall(root.current!, x))
      return
    }
    const w = way.current; way.current = null
    if (from.current) { const b = from.current; from.current = null; if (!still && !slides) stage.current?.comeFrom(b); return }
    root.current!.scrollTop = 0
    if (!w || still) root.current!.querySelector('.show')?.animate({ opacity: [0, 1] }, STILL)
    else if (slides) ink.current!.animate({ opacity: [0, 1], transform: [`translateX(${w.dir * 28}px)`, 'none'] }, { duration: CALM, easing: ARRIVE })
    else stage.current?.arrive(w.dir, w.at)
  }, [x, whole])
  // The words change with the picture, and are there a moment after it.
  useLayoutEffect(() => { if (!leaving) root.current!.querySelector('.words')?.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE }) }, [x, beside])

  // Back to its own place, wherever the wall has it now.
  useLayoutEffect(() => {
    if (!leaving) { root.current!.querySelectorAll('.fades').forEach((e) => e.getAnimations().forEach((a) => a.cancel())); return }
    let gone = false; const done = () => { if (!gone) { gone = true; onGone() } }
    const inside = root.current!.contains(document.activeElement) || document.activeElement === document.body
    const t = setTimeout(done, 900), frame = requestAnimationFrame(() => { // after the frame has scrolled the wall back
      const to = still || whole ? null : slides ? windowOnWall(true) : onWall(root.current!, x, true)
      const button = root.current!.closest('.v-artifacts')?.querySelector<HTMLElement>(`.wall [data-id="${CSS.escape(x.id)}"]`)
      if (inside) button?.focus({ preventScroll: true })
      const ms = still ? STILL : 200
      root.current!.querySelectorAll('.fades').forEach((e) => e.animate({ opacity: 0 }, { duration: ms, easing: LEAVE, fill: 'forwards' }))
      if (!to) { root.current!.querySelector('.show')?.animate({ opacity: 0 }, { duration: ms, easing: LEAVE, fill: 'forwards' }).finished.then(done, () => {}); return }
      if (slides) { const e = ink.current!, a = e.getBoundingClientRect(); fly(a, to as DOMRect, done); e.style.visibility = 'hidden' } else stage.current?.goTo(to as Box, done)
    })
    return () => { gone = true; clearTimeout(t); cancelAnimationFrame(frame) }
  }, [leaving])
  useEffect(() => () => flight.current.forEach((m) => m.stop()), [])

  useEffect(() => { if (!under) title.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    if (under || leaving) return
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || root.current?.closest('[inert]')) return
      if (e.key === 'Escape') { e.preventDefault(); if (whole) turn(false); else if (!stage.current?.out()) onClose() }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { if (e.target === ink.current) return; const d = e.key === 'ArrowRight' ? 1 : -1; e.preventDefault(); if (!stage.current?.pan(d, 0)) go(d) }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && stage.current?.pan(0, e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault()
      else if (e.key === '+' || e.key === '=') stage.current?.closer(1.6)
      else if (e.key === '-') stage.current?.closer(1 / 1.6)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  // The picture beside it is fetched ahead, so the next press shows it at once.
  useEffect(() => { const t = setTimeout(() => { for (const y of [next, prev]) if (y) new Image().src = sharpest(y.pic, small ? innerWidth : Math.min(y.cap, innerWidth * 0.6)) }, 400); return () => clearTimeout(t) }, [x])

  const look = (z: NonNullable<Picture['zoom']>) => { if (small) root.current!.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' }); stage.current?.look(z) }
  return (
    <div ref={root} class={`open ${small ? 'is-small' : beside ? 'is-beside' : 'is-under'}${slides ? ' slides' : ''}`} role="dialog" aria-label={tidy(x.title)} data-cover onKeyDown={trapTab} inert={leaving || undefined}>
      <div class="dim fades" ref={dim} onClick={onClose} />
      <div class="show" style={!small && !beside ? { '--ink-room': `min(56vh, calc(min(100vw - ${168 + 2 * EDGE}px, ${x.cap}px) / ${x.shape} + ${2 * EDGE}px))` } : undefined}>
        {slides ? <Ink key={x.id} x={x} at={startOf(made, x)} box={ink} /> : <Stage key="stage" handle={stage} x={x} page={whole ? page : null} base={base} small={small} still={still} beside={[prev, next]} onSwipe={go} onEmpty={onClose} />}
      </div>
      <Words key={x.id} f={f} x={x} title={title} page={!!page} whole={whole} onWhole={() => turn(!whole)} onLook={slides ? null : look} openPerson={openPerson} />
      <nav class="turns fades" aria-label="Pictures">
        <button class="dw-glass dw-tap" aria-label="Previous" disabled={!prev} onClick={() => go(-1)}><Icon name="back" /></button>
        <button class="dw-glass dw-tap" aria-label="Next" disabled={!next} onClick={() => go(1)}><Icon name="next" /></button>
      </nav>
      <button class="x dw-glass dw-tap fades" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      {small && x.strip && <span class="flying" aria-hidden="true"><img src={sharpest(x.pic, innerWidth)} alt="" /></span>}
      <p class="said" aria-live="polite">{leaving ? '' : tidy([x.title, x.when].filter(Boolean).join(', '))}</p>
    </div>
  )
}

/** A strip on a phone: the ink large, and the whole strip under it with a window to slide along. */
function Ink({ x, at, box }: { x: Piece; at: number; box: { current: HTMLDivElement | null } }) {
  const rail = useRef<HTMLDivElement>(null), win = useRef<HTMLSpanElement>(null)
  const show = () => { const e = box.current, w = win.current; if (!e || !w) return; const all = e.scrollWidth; w.style.left = `${(e.scrollLeft / all) * 100}%`; w.style.width = `${(e.clientWidth / all) * 100}%`; rail.current!.hidden = all <= e.clientWidth + 2 }
  useLayoutEffect(() => {
    const e = box.current!, put = () => { e.scrollLeft = Math.max(0, at * e.scrollWidth - 8); show() }
    put(); const o = new ResizeObserver(put); o.observe(e); return () => o.disconnect()
  }, [x, at])
  const drag = (e: PointerEvent) => { if (e.type === 'pointermove' && !(e.buttons & 1)) return; const r = rail.current!.getBoundingClientRect(), i = box.current!; if (e.type === 'pointerdown') rail.current!.setPointerCapture(e.pointerId); i.scrollLeft = ((e.clientX - r.left) / r.width) * i.scrollWidth - i.clientWidth / 2 }
  const top = x.pic.max ? `min(var(--ink), ${x.pic.max / x.shape}px)` : `min(var(--ink), max(${Math.round(x.pic.height)}px, 120px))`
  return (
    <>
      <div class="ink" ref={box} tabIndex={0} role="group" aria-label="The writing, to slide along" onScroll={show} style={{ height: top }}><img src={sharpest(x.pic, 300 * x.shape)} alt={altFor(x.pic)} width={x.pic.width} height={x.pic.height} draggable={false} onLoad={show} /></div>
      <div class="rail dw-print" ref={rail} aria-hidden="true" onPointerDown={drag} onPointerMove={drag}><span class="rail-in"><img src={sharpest(x.pic, innerWidth)} alt="" width={x.pic.width} height={x.pic.height} draggable={false} /><span class="window" ref={win} /></span></div>
    </>
  )
}

/** What it is, what it says, who's in it, and how we know. */
function Words({ f, x, title, page, whole, onWhole, onLook, openPerson }: { f: Family; x: Piece; title: { current: HTMLHeadingElement | null }; page: boolean; whole: boolean; onWhole(): void; onLook: ((z: NonNullable<Picture['zoom']>) => void) | null; openPerson(id: string): void }) {
  const [why, setWhy] = useState(false), p = x.pic, more = x.says.slice(1), looks = onLook && !whole ? x.says.filter((y) => y.zoom && y.zoom[2] * y.zoom[3] < 0.45) : []
  const proof = x.says.filter((y) => y.why || y.source || y.missing)
  return (
    <section class="words dw-glass is-read fades" aria-label="About it">
      <h2 class="dw-part" ref={title} tabIndex={-1}>{tidy(x.title)}</h2>
      {x.when && <p class="dw-fact">{x.when}</p>}
      {x.strip && x.reads && <blockquote class="dw-story">{tidy(x.reads)}</blockquote>}
      {p.caption && tidy(p.caption).replace(/\.$/, '') !== tidy(x.title) && <p class={x.strip && x.reads ? 'says' : 'dw-story'}>{tidy(p.caption)}</p>}
      {more.map((y) => <p class="says" key={y.id}>{y.title && y.title !== p.title && <><b>{tidy(y.title)}</b> </>}{tidy(y.caption)}{y.reads && y.reads !== p.reads ? ` ${tidy(y.reads)}` : ''}</p>)}
      {p.cut && <p class="dw-small dw-quiet">{tidy(p.cut)}</p>}
      <div class="acts">
        {looks.map((y) => <button key={y.id} onClick={() => onLook!(y.zoom!)}><span class="dw-link">{looks.length > 1 ? tidy(y.title) : 'Look Closer'}</span></button>)}
        {page && <button onClick={onWhole} aria-pressed={whole}><span class="dw-link">{whole ? 'Just This Part' : 'Whole Page'}</span></button>}
        {proof.length > 0 && <button aria-expanded={why} aria-label={p.label ? `${tidy(p.label)}. How we know` : undefined} onClick={() => setWhy(!why)}><span class="dw-link">{p.label ? tidy(p.label) : 'How We Know'}</span></button>}
      </div>
      {why && <div class="proof">{proof.map((y) => (
        <div key={y.id}>
          {y.why && <p>{tidy(y.why)}</p>}
          {y.missing && y.label !== 'On record' && <p>{tidy(y.missing)}</p>}
          {(y.source || y.url) && <p class="dw-small">{tidy(y.source)} {y.url && <a class="dw-link" href={y.url} target="_blank" rel="noreferrer">See the source</a>}{y.license && <> <a class="dw-link" href={y.license.url} target="_blank" rel="noreferrer">{y.license.name}</a></>}</p>}
        </div>
      ))}</div>}
      {x.people.length > 0 && <ul class="who" aria-label="Who’s in it">{x.people.map((id) => { const q = f.get(id)!; return <li key={id}><button onClick={() => openPerson(id)}><span class="dw-name">{tidy(nameFor(f, q))}</span>{q.name.known && q.id !== 'you' && <span class="dw-small">{tidy(kinWord(f, q))}</span>}{faceOf(q)?.face && <span class="dw-round is-small"><Face p={q} /></span>}</button></li> })}</ul>}
    </section>
  )
}
