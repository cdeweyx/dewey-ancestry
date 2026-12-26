import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import { kindWord, kinWord, MEANS, NOT_OURS } from '../../data/words.ts'
import { Icon } from '../../ui/icons.tsx'
import { altFor, Round, tidy } from '../../ui/bits.tsx'
import { usePull } from '../../ui/sheet.tsx'
import { ARRIVE, CALM, LEAVE, settle, STILL, type Moving } from '../../motion.ts'
import { Lost, useAgain } from './again.tsx'
import { EDGE } from './look.ts'
import { closerOf, goldOf, isLedger, leadOf, pageOf, placeOf, rowOf, startOf, type Made, type Row } from './made.ts'
import { called, ROOM, saysMore, type Piece } from './pieces.ts'
import { Band, Stage, type Box, type StageHandle } from './stage.tsx'
import { sharpest, Under } from './wall.tsx'

interface Props {
  f: Family; list: Piece[]; x: Piece; made: Made; base: string | null; small: boolean; still: boolean
  /** Somebody's page is open over it, so the keys belong to that */
  under: boolean
  /** Closed, and on its way back to the wall */
  leaving: boolean
  onGo(id: string): void; onClose(): void; onGone(): void; openPerson(id: string): void
  /** Where its pictures hang, when that isn't the wall */
  home?: Home
}
/** Where a picture came from, to grow out of and go back to. `bring` may scroll it into view first. */
export interface Home {
  /** All of the picture, on the screen, or null when it can't be seen there and fades instead */
  place(x: Piece, bring: boolean): Box | null
  /** The window it shows through, on a phone */
  glass(x: Piece): DOMRect | null
  /** What has the focus once it's closed */
  button(x: Piece): HTMLElement | null
}
/** Where a picture hangs on the wall now: the whole picture's place on the screen, even when only a part of it shows. */
function onWall(on: HTMLElement | null, x: Piece, bring: boolean): Box | null {
  const at = on?.querySelector<HTMLElement>('.dw-print'); if (!at) return null
  let r = at.getBoundingClientRect()
  if (bring && (r.bottom < 80 || r.top > innerHeight - 80)) { at.scrollIntoView({ block: 'center' }); r = at.getBoundingClientRect() }
  // One that shows only a part of a tall page fades instead.
  if (r.bottom < 0 || r.top > innerHeight || !r.width || at.dataset.part !== undefined) return null
  const h = r.height - 2 * EDGE
  return { x: r.left + EDGE - Number(at.dataset.off ?? 0), y: r.top + EDGE, w: h * x.shape, h }
}

/** One picture, grown out of its place on the wall, with what it is and who's in it. */
export function Open({ f, list, x, made, base, small, still, under, leaving, onGo, onClose, onGone, openPerson, home }: Props) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<StageHandle>(null), ink = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), dim = useRef<HTMLDivElement>(null)
  const [whole, setWhole] = useState(false), page = base ? pageOf(made, x) : null, row = rowOf(made, x), gold = page ? goldOf(made, x, page) : []
  // On a phone a strip is a window that slides along the ink. Everything else, and every whole page, is on the stage.
  const slides = small && x.strip && !whole
  const n = list.indexOf(x), next = list[n + 1], prev = n > 0 ? list[n - 1] : undefined

  // Where the picture was on the screen before it changed places, so the change starts there.
  const from = useRef<Box | null>(null), way = useRef<{ dir: number; at: number | null } | null>(null)
  const nowAt = (): Box | null => { if (!slides) return stage.current?.where() ?? null; const e = ink.current?.querySelector('img'); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }
  const turn = (on: boolean) => { from.current = nowAt(); setWhole(on) }
  /** Another one takes its place. `at` is how far a finger had already carried it. */
  const go = (dir: number, at: number | null = null) => { const y = dir > 0 ? next : prev; if (!y || leaving) return false; way.current = { dir, at }; setWhole(false); onGo(y.id); return true }

  // Growing out of the wall on a phone, and going back to it. It goes over the sheet, as a window, since only a part of a strip shows at both ends.
  const flight = useRef<Moving[]>([]), land = useRef<(() => void) | null>(null), leave = useRef<(() => void) | null>(null)
  const fly = (a: DOMRect | null, b: DOMRect | null, back: boolean, end: () => void) => {
    flight.current.forEach((m) => m.stop()); flight.current = []; land.current = null
    const win = root.current?.querySelector<HTMLElement>('.ar-flying'), pic = win?.querySelector('img')
    if (!a || !b || !win || !pic) return end()
    const share = (r: DOMRect, wall: boolean) => { const w = r.height * x.shape; return Math.min(Math.max(0, (wall ? leadOf : startOf)(made, x) * w - 8), Math.max(0, w - r.width)) / w * 1000 }
    win.style.display = 'block'
    const down = land.current = () => { win.style.display = 'none'; flight.current = []; land.current = null; end() }
    flight.current = [
      settle(win, [a.left, a.top, a.width, a.height], [b.left, b.top, b.width, b.height], [], ([l, t, w, h]) => ({ left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${h}px` }), down, 14),
      settle(pic, [share(a, !back)], [share(b, back)], [], ([s]) => ({ transform: `translateX(${-s / 10}%)` }), undefined, 14),
    ]
    Object.assign(win.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` }); pic.style.transform = `translateX(${-share(b, back) / 10}%)`
  }
  /** Where the picture is on the sheet now. */
  const spot = () => (slides ? ink.current! : root.current!.querySelector('.ar-held')!).getBoundingClientRect()
  /** Where it will be once the sheet has come up. The stage says so itself, since on the first draw what's on it hasn't got its size yet. */
  const landing = () => { const r = slides ? spot() : stage.current!.rest(), leaf = root.current!.querySelector<HTMLElement>('.ar-leaf')!, up = leaf.getBoundingClientRect().top - leaf.offsetTop; return 'w' in r ? new DOMRect(r.x, r.y - up, r.w, r.h) : new DOMRect(r.x, r.y - up, r.width, r.height) }
  const showIt = (on: boolean) => { root.current!.querySelector<HTMLElement>('.ar-shown')!.style.visibility = on ? '' : 'hidden' }
  const scroller = () => root.current!.querySelector<HTMLElement>('.ar-scroll') ?? root.current!
  const wall = (y: Piece) => root.current!.closest('.v-artifacts')?.querySelector<HTMLElement>(`.ar-wall [data-id="${CSS.escape(y.id)}"]`) ?? null
  const origin: Home = home ?? {
    place: (y, bring) => onWall(wall(y), y, bring),
    glass: (y) => (onWall(wall(y), y, false) && wall(y)!.querySelector('.ar-glass-in')?.getBoundingClientRect()) || null,
    button: (y) => wall(y) ?? root.current!.closest('.v-artifacts')?.querySelector('h1') ?? null,
  }

  const first = useRef(true)
  useLayoutEffect(() => {
    if (leaving) return
    if (first.current) {
      first.current = false
      dim.current?.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE })
      if (still) { root.current!.querySelector('.ar-shown')?.animate({ opacity: [0, 1] }, STILL); return }
      if (small) { const a = origin.glass(x); if (a) { showIt(false); fly(a, landing(), false, () => showIt(true)) } } else stage.current?.comeFrom(origin.place(x, false))
      return
    }
    const w = way.current; way.current = null
    if (from.current) { const b = from.current; from.current = null; if (small) scroller().scrollTop = 0; /* what was pressed is far under the page */ if (!still && !slides) stage.current?.comeFrom(b); return }
    scroller().scrollTop = 0
    if (!w || still) root.current!.querySelector('.ar-shown')?.animate({ opacity: [0, 1] }, STILL)
    else if (slides) ink.current!.animate({ opacity: [0, 1], transform: [`translateX(${w.dir * 28}px)`, 'none'] }, { duration: CALM, easing: ARRIVE })
    else stage.current?.arrive(w.dir, w.at)
  }, [x, whole])
  // The words change with the picture, and are there a moment after it.
  useLayoutEffect(() => { if (!leaving) root.current!.querySelectorAll('.ar-words').forEach((e) => e.animate({ opacity: [0, 1] }, { duration: still ? STILL : CALM, easing: ARRIVE })) }, [x])

  // Turning the phone moves everything, so nothing flies on to where a place used to be. On its way in, it's there at once at its new size. On its way out, it's gone.
  useLayoutEffect(() => {
    let wide = innerWidth
    const turned = () => { if (innerWidth === wide) return; wide = innerWidth; flight.current.forEach((m) => m.stop()); stage.current?.stop(); if (leave.current) return leave.current(); land.current?.(); root.current!.querySelector('.ar-leaf')?.getAnimations().forEach((a) => a.finish()) /* the sheet was still coming up around it */ }
    addEventListener('resize', turned); return () => removeEventListener('resize', turned)
  }, [])
  // Back to its own place, wherever the wall has it now.
  useLayoutEffect(() => {
    if (!leaving) { root.current!.style.visibility = ''; root.current!.querySelectorAll('.ar-fades').forEach((e) => e.getAnimations().forEach((a) => a.cancel())); return }
    let gone = false; const done = () => { if (!gone) { gone = true; onGone() } }
    const inside = root.current!.contains(document.activeElement) || document.activeElement === document.body
    // Somebody's page may have opened in the meantime, and then the focus is there.
    const focus = () => { if (inside && (root.current!.contains(document.activeElement) || document.activeElement === document.body)) origin.button(x)?.focus({ preventScroll: true }) }
    // The wall takes two frames to hang everything again. Then it's brought to where this one is.
    leave.current = () => { leave.current = null; root.current!.style.visibility = 'hidden'; requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone) { origin.place(x, true); focus(); done() } })) }
    const t = setTimeout(done, 900), frame = requestAnimationFrame(() => { // after the frame has scrolled the wall back
      const there = origin.place(x, true), to = still || whole ? null : small ? origin.glass(x) : there
      focus()
      const ms = still ? STILL : 200
      root.current!.querySelectorAll('.ar-fades').forEach((e) => e.animate({ opacity: 0 }, { duration: ms, easing: LEAVE, fill: 'forwards' }))
      if (!to && small) { setTimeout(done, still ? STILL : 300); return } // the sheet takes it down
      if (!to) { root.current!.querySelector('.ar-shown')?.animate({ opacity: 0 }, { duration: ms, easing: LEAVE, fill: 'forwards' }).finished.then(done, () => {}); return }
      if (small) { fly(spot(), to as DOMRect, true, done); showIt(false) } else stage.current?.goTo(to as Box, done)
    })
    return () => { gone = true; leave.current = null; clearTimeout(t); cancelAnimationFrame(frame) }
  }, [leaving])
  useEffect(() => () => flight.current.forEach((m) => m.stop()), [])

  useEffect(() => { if (!under) title.current?.focus({ preventScroll: true }) }, [])
  // What had the focus may have gone with the last picture's words. Without this, Tab would start from nowhere.
  useLayoutEffect(() => { if (!under && !leaving && !root.current!.contains(document.activeElement)) title.current?.focus({ preventScroll: true }); root.current!.querySelector('.ar-read')?.scrollTo(0, 0) }, [x])
  // Under somebody's page it's out of reach, a moment later, so that page can first see what opened it.
  const [covered, setCovered] = useState(false)
  useLayoutEffect(() => { if (!under) { setCovered(false); return } const t = setTimeout(() => setCovered(true), 100); return () => clearTimeout(t) }, [under])
  const stepped = useRef(0), flat = useFlat()
  useEffect(() => {
    if (under || leaving) return
    const k = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || root.current?.closest('[inert]')) return
      // Tab goes around inside it, wherever a press has left the focus.
      if (e.key === 'Tab') {
        const box = root.current!, all = [...box.querySelectorAll<HTMLElement>('a[href],button,[tabindex="0"]')].filter((y) => y.getClientRects().length), on = document.activeElement, at = all.indexOf(on as HTMLElement)
        if (e.shiftKey ? at <= 0 : at === all.length - 1 || on === box || !box.contains(on)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0]?.focus() }
        return
      }
      if (e.altKey) return
      if (e.key === 'Escape') { e.preventDefault(); if (whole) turn(false); else if (!stage.current?.out()) onClose() }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        if (e.target === ink.current) return
        // Close up they move along the picture, and from its edge a new press goes on. Held down, they go no faster than a browser lets the address change.
        const d = e.key === 'ArrowRight' ? 1 : -1, moved = stage.current?.pan(d, 0) ?? null; e.preventDefault()
        if (moved || e.repeat && (moved === false || e.timeStamp - stepped.current < 120)) return
        stepped.current = e.timeStamp; go(d)
      }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && stage.current?.pan(0, e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault()
      else if (e.key === '+' || e.key === '=') stage.current?.closer(1.6)
      else if (e.key === '-') stage.current?.closer(1 / 1.6)
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  // The picture beside it is fetched ahead, so the next press shows it at once.
  useEffect(() => { const t = setTimeout(() => { for (const y of [next, prev]) if (y) new Image().src = sharpest(y.pic, small ? innerWidth : Math.min(y.pic.width, innerWidth * 0.6)) }, 400); return () => clearTimeout(t) }, [x])

  const look = (z: NonNullable<Picture['zoom']>) => { if (small) scroller().scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' }); stage.current?.look(z) }
  const away = (under && covered) || undefined // on a computer the arrows still go on from here, and close that page
  const show = <div class="ar-shown" inert={small ? undefined : away}>{slides ? <Ink key={x.id} x={x} at={startOf(made, x)} row={row} box={ink} /> : <Stage key="stage" handle={stage} x={x} row={row} page={page} gold={gold} ledger={isLedger(x)} whole={whole} base={base} small={small} still={still} beside={[prev, next]} onSwipe={go} onEmpty={onClose} />}</div>
  const turns = list.length > 1 && (
    <nav class="ar-turns ar-fades" aria-label="Pictures">
      <button class="dw-glass dw-tap" aria-label="Previous" aria-disabled={!prev || undefined} onClick={() => go(-1)}><Icon name="back" /></button>
      <button class="dw-glass dw-tap" aria-label="Next" aria-disabled={!next || undefined} onClick={() => go(1)}><Icon name="next" /></button>
    </nav>
  )
  const close = <button inert={small ? undefined : away} class={`ar-close dw-tap ar-fades${small ? ' dw-glass' : ''}`} aria-label="Close" onClick={onClose}><Icon name="close" /></button>
  const about = { f, x, page: !!page, whole, small, place: small ? '' : placeOf(made, x), onWhole: () => turn(!whole), closer: slides || page ? [] : closerOf(made, x), onLook: look, openPerson }
  return (
    <div ref={root} class={`ar-open ${small ? 'is-small' : 'is-wide'}${under ? ' is-under' : ''}`} role="dialog" aria-label={tidy(x.title)} aria-modal={!small && !under ? 'true' : undefined} tabIndex={-1} data-cover={!small || flat || undefined} inert={leaving || (small && away) || undefined}>
      <div class={`ar-fades ${small ? 'dw-dim' : 'dw-over'}`} ref={dim} inert={away} onClick={onClose} />
      {small ? (
        <Leaf leaving={leaving} onClose={onClose} close={close}>
          <header class="ar-words"><Title x={x} title={title} /></header>
          {show}
          <section class="ar-words" aria-label="About This Picture"><About key={x.id} {...about} />{turns}</section>
        </Leaf>
      ) : <>{show}<section inert={away} class="ar-words dw-glass is-read ar-fades" aria-label="About This Picture"><div class="ar-read"><Title x={x} title={title} place={about.place} /><About key={x.id} {...about} /></div></section>{turns}{close}</>}
      {small && <span class={`ar-flying${x.strip ? '' : ' is-print'}`} aria-hidden="true"><img src={sharpest(x.pic, innerWidth)} alt="" onLoad={(e) => { e.currentTarget.style.visibility = '' }} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} /></span>}
      <p class="ar-said" aria-live="polite">{leaving ? '' : tidy([x.title, x.under.replace(ROOM, ', ')].filter(Boolean).join(', '))}</p>
    </div>
  )
}

/** A phone held sideways, where the ink has the whole screen and nothing of the frame's may lie on it. */
function useFlat() {
  const m = useMemo(() => matchMedia('(max-height: 480px) and (orientation: landscape) and (pointer: coarse)'), []), [flat, set] = useState(m.matches)
  useEffect(() => { const f = () => set(m.matches); f() /* it can turn before this listens */; m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return flat
}
/** On a phone it's a sheet, the same as a person's: it comes up from the bottom, and a pull down from its top closes it. */
function Leaf({ leaving, onClose, close, children }: { leaving: boolean; onClose(): void; close: ComponentChildren; children: ComponentChildren }) {
  const { box, on } = usePull({ small: true, fill: true, enter: true, shut: onClose, quit: () => true, leaving })
  return <div class="ar-leaf" ref={(e) => { box.current = e }} {...on}><i class="ar-grab" aria-hidden="true" /><div class="ar-scroll" data-scroll>{children}</div>{close}</div>
}

/** A strip on a phone: the ink large, and the whole strip under it with a window to slide along. */
function Ink({ x, at, row, box }: { x: Piece; at: number; row: Row | null; box: { current: HTMLDivElement | null } }) {
  const src = sharpest(x.pic, 300 * x.shape), { bad, busy, again, lose } = useAgain(src), [here, setHere] = useState(false), [thin, setThin] = useState(sharpest(x.pic, innerWidth))
  const rail = useRef<HTMLDivElement>(null), win = useRef<HTMLSpanElement>(null)
  const show = () => { const e = box.current, w = win.current; if (!e || !w) return; const all = e.scrollWidth; w.style.left = `${(e.scrollLeft / all) * 100}%`; w.style.width = `${(e.clientWidth / all) * 100}%`; rail.current!.hidden = all <= e.clientWidth + 2 }
  useLayoutEffect(() => {
    const e = box.current!, put = () => { e.scrollLeft = Math.max(0, at * e.scrollWidth - 8); show() }
    put(); const o = new ResizeObserver(put); o.observe(e); return () => o.disconnect()
  }, [x, at, bad])
  const drag = (e: PointerEvent) => { if (e.type === 'pointermove' && !(e.buttons & 1)) return; const r = rail.current!.getBoundingClientRect(), i = box.current!; if (e.type === 'pointerdown') rail.current!.setPointerCapture(e.pointerId); i.scrollLeft = ((e.clientX - r.left) / r.width) * i.scrollWidth - i.clientWidth / 2 }
  // Tall enough to read, and never so tall that less than a quarter of the line is in the window.
  const some = `calc(var(--across) / ${x.shape})`, top = x.pic.max ? `min(var(--ink), ${x.pic.max / x.shape}px)` : `min(var(--ink), max(min(${Math.round(x.pic.height)}px, ${some}), var(--least)))`
  return (
    <>
      <div class="ar-ink" ref={box} tabIndex={bad ? undefined : 0} role="group" aria-label={bad ? undefined : 'The writing. Scroll sideways to read it.'} onScroll={show} style={{ height: top }}>
        {bad ? <Lost busy={busy} again={again} /> : <span class="ar-ink-in"><img src={src} alt={altFor(x.pic)} width={x.pic.width} height={x.pic.height} draggable={false} style={here ? undefined : { visibility: 'hidden' }} onLoad={() => { setHere(true); show() }} onError={() => { setHere(false); lose() }} />{here && row && <Band row={row} shape={x.shape} />}</span>}
      </div>
      {!bad && <div class="ar-rail dw-print" ref={rail} aria-hidden="true" style={here ? undefined : { visibility: 'hidden' }} onPointerDown={drag} onPointerMove={drag}><span class="ar-rail-in"><img src={thin} alt="" width={x.pic.width} height={x.pic.height} draggable={false} onError={() => setThin(src)} /><span class="ar-window" ref={win} /></span></div>}
    </>
  )
}

/** The title and one date. Who's in it is in the list right there, so only a doubt is said with the date, and with a place that goes after the sentence instead. */
const Title = ({ x, title, place }: { x: Piece; title: { current: HTMLHeadingElement | null }; place?: string }) => { const under = place || !x.sure ? [x.when, place].filter(Boolean).join(', ') : x.under; return <><h2 class="dw-part" ref={title} tabIndex={-1}>{tidy(x.title)}</h2>{under && <p class="dw-fact"><Under x={{ under, sure: place ? '' : x.sure }} /></p>}</> }

/** What it is, who's in it, how we know, and last the words on it. On a phone the people come first, right under the ink. */
function About({ f, x, page, whole, small, place, onWhole, closer, onLook, openPerson }: { f: Family; x: Piece; page: boolean; whole: boolean; small: boolean; place: string; onWhole(): void; closer: Picture[]; onLook(z: NonNullable<Picture['zoom']>): void; openPerson(id: string): void }) {
  const [why, setWhy] = useState(false), p = x.pic, looks = whole ? [] : closer
  const proof = x.says.filter((y) => y.why || y.source || y.missing), reads = [...new Set(x.says.map((y) => y.reads).filter(Boolean))]
  const says = x.says.filter((y, n) => y.caption && saysMore(y.caption, [x.title, x.when, place, ...x.people.flatMap((id) => { const q = f.get(id)!; return [called(f, q), q.name.known ? q.name.full : ''] })]) && x.says.findIndex((z) => z.caption === y.caption) === n)
  const sure = place && x.sure && x.label ? kindWord(x.label) : null
  const typed = reads.length > 0 && p.kind === 'Record' && <div class="ar-typed"><h3 class="dw-small">What It Says</h3>{reads.map((r) => <p class="dw-small" key={r}>{tidy(/^\p{Ll}/u.test(r) ? `…${r}` : r)}</p>)}</div>
  const knows = proof.length > 0 || (!small && !!typed)
  const who = x.people.length > 0 && <ul class="ar-people" aria-label="Who’s in It">{x.people.map((id) => { const q = f.get(id)!, is = tidy(kinWord(f, q)), name = tidy(called(f, q)); return <li key={id}><button onClick={() => openPerson(id)}><span class="is-who"><span class="dw-name">{name}</span>{is && is !== name && <span class="dw-small">{is}</span>}</span><Round p={q} /></button></li> })}</ul>
  return (
    <>
      {small && who}
      {says.map((y, n) => <p class={n ? 'ar-says' : 'dw-story'} key={y.id}>{tidy(y.caption)}{sure && !n && <span class="dw-small"> {tidy(sure)}</span>}</p>)}
      {sure && !says.length && <p class="dw-small dw-quiet">{tidy(sure)}</p>}
      {!small && who}
      {(looks.length > 0 || page || knows) && <div class="ar-ways">
        {looks.map((y) => <button key={y.id} onClick={() => onLook(y.zoom!)}><span class="dw-link">{looks.length > 1 ? tidy(y.title) : 'Look Closer'}</span></button>)}
        {page && <button onClick={onWhole}><span class="dw-link">{whole ? 'Just This Part' : 'Whole Page'}</span></button>}
        {knows && <button aria-expanded={why} onClick={() => setWhy(!why)}><span class="dw-link">How We Know</span></button>}
      </div>}
      {why && <div class="ar-proof">{p.label && (MEANS[p.label as keyof typeof MEANS] || p.label === 'From the time') && <p>{tidy(MEANS[p.label as keyof typeof MEANS] || NOT_OURS)}</p>}{proof.map((y) => (
        <div key={y.id}>
          {y.why && <p>{tidy(y.why)}</p>}
          {y.missing && y.label !== 'On record' && <p>{tidy(y.missing)}</p>}
          {(y.source || y.url) && <p class="dw-small">{tidy(y.source)} {y.url && <a class="dw-link" href={y.url} target="_blank" rel="noreferrer">See It Online</a>}{y.license && <> <a class="dw-link" href={y.license.url} target="_blank" rel="noreferrer">{y.license.name}</a></>}</p>}
        </div>
      ))}</div>}
      {(small || why) && typed}
      {p.kind === 'Drawing' && <p class="dw-small dw-quiet">Drawing</p>}
      {p.cut && <p class="dw-small dw-quiet">{tidy(p.cut)}</p>}
    </>
  )
}
