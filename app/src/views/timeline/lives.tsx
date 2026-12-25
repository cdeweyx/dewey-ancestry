import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { lifespan } from '../../data/family.ts'
import type { Person } from '../../data/types.ts'
import { yearsOf as saidYears } from '../../data/words.ts'
import { settle, type Moving } from '../../motion.ts'
import type { ViewProps } from '../view.ts'
import { Crowd, nearest, type Spot } from './crowd.ts'
import { apartFrom, beside, called, centuries, closeFamily, company, inOrder, pack, scaleFor, together, type Bar, type Kin, type Life } from './lives.ts'
import { FEW, LINE, REACH, ROW, ROW_MOST, SCALE_TOP, STRIP, THICK } from './look.ts'
import { FEEL, floorFor, slideBy, yearCut } from './slide.ts'

interface Props extends Pick<ViewProps, 'f' | 'setPath' | 'openPerson' | 'person' | 'still' | 'lit' | 'inset'> { lives: Life[]; at: Map<string, Life>; id: string; /** their close family has risen out of the crowd */ risen: boolean }
type Row = Kin

const plainYears = (p: Person) => (p.living && !p.born ? '' : lifespan(p))
/** Somebody's years, and how sure we are of them when no record gives them: "Probably 1822 to 1896". Never how sure on a living person. */
const yearsOf = (p: Person) => { const { years, label } = saidYears(p); return (p.living ? '' : apartFrom(years, label)) || plainYears(p) }
/** The path to somebody in this half of the view. */
export const livesPath = (id: string, risen = false) => ['lives', id, ...(risen ? ['family'] : [])]

/** Everybody as one thin line on a fixed scale of years, with one person picked and everybody alive at the same time dark. A computer only. */
export function Lives({ f, lives, at, id, risen, setPath, openPerson, person, still, lit, inset }: Props) {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), crowd = useRef<Crowd | null>(null), slide = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0, rem: 17 })
  const [on, setOn] = useState<number>(-1) // the line under the mouse, or the one the arrow keys are at
  const me = at.get(id)!, name = called(f, me.p)

  useLayoutEffect(() => {
    const el = stage.current!, read = () => setSize((was) => { const w = el.clientWidth, h = el.clientHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize); return was.w === w && was.h === h && was.rem === rem ? was : { w, h, rem } })
    crowd.current = new Crowd(canvas.current!, LINE.dots, LINE.least)
    read(); const o = new ResizeObserver(read); o.observe(el)
    return () => { o.disconnect(); crowd.current?.stop() }
  }, [])

  const { w, h, rem } = size
  const drawn = useMemo(() => { const scale = scaleFor(lives, w, undefined, [LINE.dots + 2, 2]); return { scale, ...pack(lives, scale, LINE) } }, [lives, w])
  const { scale, bars } = drawn
  const scene = useMemo(() => {
    // Above the crowd: their close family, or else a few people from all over the family who were alive at the same time.
    // A family has the whole page, and the crowd fades out where it stands.
    const few = company(lives, me, FEW), kin = risen ? closeFamily(f, at, id) : few, k = rem / 17, gap = STRIP.label * k, top = SCALE_TOP * k
    const least = (matchMedia('(pointer: coarse)').matches ? ROW.touch : ROW.least) * k, stripH = Math.max(h * STRIP.crowd, h - top - gap - (few.length + 1) * ROW.few * k), all = risen ? h - top : h - stripH - gap - top
    const room = risen && (kin.length + 1) * least > all ? all - ROW.more * k : all, fits = Math.max(1, Math.floor(room / least) - 1)
    const close: Row[] = inOrder([{ life: me, word: '', near: 0, only: !risen }, ...kin.slice(0, fits)])
    const pitch = Math.min((risen ? ROW.most : ROW.few) * k, room / Math.max(1, close.length)), rowOf = new Map(close.map((r, i) => [r.life.p.id, top + pitch * (i + 0.5)]))
    const from = h - stripH, step = Math.min(ROW_MOST, (h - from - 4) / Math.max(1, drawn.rows)), thick = Math.min(THICK.crowd, Math.max(0.75, step * 0.56))
    const spots = bars.map((b): Spot => {
      const own = rowOf.get(b.life.p.id), shade = b.life === me ? 2 : (lit ? lit.has(b.life.p.id) : together(me, b.life)) ? 1 : 0 // while somebody is being looked for, it's whoever matches
      return own !== undefined ? { y: own, h: shade === 2 ? THICK.picked : THICK.row, shade: shade || 1, open: 1, show: 1 } : { y: from + step * (b.row + 0.5), h: thick, shade, open: b.life.guess ? 1 : 0, show: risen ? 0 : shade === 1 ? STRIP.dark : 1 }
    })
    return { close, pitch, top, spots, stripTop: h - stripH, more: risen ? Math.max(0, kin.length - fits) : 0 }
  }, [drawn, h, rem, id, risen, f, at, lit, lives])

  // The first drawing is simply there. After that, lines go from wherever they are.
  const was = useRef<{ bars: Bar[]; w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    if (!w || !h) return
    const c = crowd.current!, resized = !was.current || was.current.w !== w || was.current.h !== h
    c.size(w, h); c.go(bars, scene.spots, !still && !resized)
    was.current = { bars, w, h }
  }, [scene, still])

  // Everybody's words, worked out together. When one row has no room for "Conor's", no row says it, so they still match.
  const mine = bars.findIndex((b) => b.life === me), rows = useMemo(() => {
    const want = bars[mine].x0 + bars[mine].x1 > w ? 'before' as const : 'after' as const
    const all = scene.close.map((r) => ({ r, bar: bars.find((b) => b.life === r.life)! })), floor = risen ? floorFor(Math.max(...all.map(({ bar }) => bar.a)) - ROW.gap, innerWidth) : 0, say = (bare: boolean) => all.map(({ r, bar }) => ({ r, bar, ...beside(f, r, me.p, r.word ? plainYears(r.life.p) : yearsOf(r.life.p), bar, w, ROW.gap, want, rem / 17, bare, floor) }))
    const whole = say(false); return risen || whole.every((x) => x.full) ? whole : say(true)
  }, [scene, f, w])

  // While somebody's page is open beside it, the whole drawing stands farther left, so whoever it's about is still in sight. It goes with the page, at the Tree's own pace.
  const [cut, setCut] = useState<{ by: number; from: number; free: number } | null>(null), run = useRef<Moving | null>(null), held = useRef(0), wasOpen = useRef(false), right = person ? inset.right : 0
  useLayoutEffect(() => {
    if (!w) return
    const el = slide.current!, from = stage.current!.getBoundingClientRect().left, free = innerWidth - right
    const stands = [...el.querySelectorAll<HTMLElement>('.tl-close-family button')].map((b, i) => ({ left: from + b.offsetLeft, right: from + b.offsetLeft + b.offsetWidth, a: from + rows[i].bar.a, z: from + rows[i].bar.z }))
    const about = scene.close.findIndex((r) => r.life.p.id === person), to = right ? -Math.round(slideBy(stands, stands[about < 0 ? scene.close.findIndex((r) => r.life === me) : about], free)) : 0
    const was = run.current?.now().x[0] ?? held.current, open = right > 0, turned = open !== wasOpen.current, feel = !turned ? FEEL.along : open ? FEEL.open : FEEL.shut
    wasOpen.current = open; setCut(right ? { by: -to, from, free } : null)
    if (to === held.current) return
    const speed = turned ? (to - was) * feel.push : run.current?.now().v[0] ?? 0
    run.current?.stop(); run.current = null; held.current = to; el.style.transform = to ? `translateX(${to}px)` : ''
    if (!still) run.current = settle(el, [was], [to], [speed], ([x]) => ({ transform: `translateX(${x}px)` }), () => { run.current = null }, feel.k)
  }, [rows, right, person, w])
  useEffect(() => () => { run.current?.stop() }, [])

  const over = on >= 0 && on < bars.length && on !== mine ? on : -1
  const lost = useRef(false), inHead = () => !!head.current?.contains(document.activeElement)
  const pick = (who: string) => { setOn(-1); if (!risen) lost.current ||= inHead(); if (who === id && risen) openPerson(who); else setPath(livesPath(who, true)) }
  const under = (e: MouseEvent) => { const r = canvas.current!.getBoundingClientRect(); return nearest(bars, scene.spots, e.clientX - r.left, e.clientY - r.top, REACH) }
  const down = () => { lost.current ||= inHead(); setPath(livesPath(id)) }
  // The list of everybody is only on the opening page, and so is the way back on the other, so the focus moves on when what had it goes.
  useLayoutEffect(() => { if (lost.current) { lost.current = false; head.current?.querySelector<HTMLElement>('h2 button')?.focus({ preventScroll: true }) } }, [risen])
  useEffect(() => {
    if (!risen || person) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('[role=dialog]')) { e.preventDefault(); down() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [risen, id, person])

  // The arrow keys walk through everybody by birth, and Enter picks.
  const order = useMemo(() => bars.map((_, i) => i).sort((a, b) => bars[a].life.from - bars[b].life.from || bars[a].row - bars[b].row), [bars])
  const now = on >= 0 ? on : mine, nowAt = order.indexOf(now)
  const key = (e: KeyboardEvent) => {
    const by = ({ ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, PageUp: -25, PageDown: 25, Home: -1e6, End: 1e6 } as Record<string, number>)[e.key]
    if (by) { e.preventDefault(); setOn(order[Math.min(order.length - 1, Math.max(0, nowAt + by))]) }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lost.current = !risen; pick(bars[now].life.p.id) }
  }

  const text = (i: number) => { const p = bars[i].life.p; return `${called(f, p)}, ${yearsOf(p).replace(/\u2002+/g, ', ') || 'living'}` }

  return (
    <div class="tl-lives">
      <header class="tl-head" ref={head}>
        {risen
          ? <><h2 aria-live="polite"><button onClick={() => openPerson(id)}><span>{name}</span></button> and close family</h2><button class={`tl-link${right ? ' tl-cut' : ''}`} inert={!!right || undefined} onClick={() => { lost.current = true; down() }}><span>Everyone</span></button></>
          : <h2 aria-live="polite">Alive at the same time as <button onClick={() => pick(id)}><span>{name}</span></button></h2>}
      </header>
      <div class="tl-stage" ref={stage}><div class="tl-slide" ref={slide}>
        <div class="tl-scale" aria-hidden="true">{centuries(scale).map((y) => <span key={y} class={cut && yearCut(cut.from + scale.x(y) - cut.by, 20 * (rem / 17), cut.free) ? 'tl-cut' : undefined} style={{ left: `${scale.x(y)}px` }}>{y}</span>)}</div>
        {w > 0 && <i class="tl-band" aria-hidden="true" style={{ left: `${bars[mine].x0}px`, width: `${bars[mine].x1 - bars[mine].x0}px`, top: `${scene.top}px` }} />}
        {w > 0 && <p class={`tl-others${risen ? ' tl-cut' : ''}`} aria-hidden={risen || undefined} style={{ top: `${scene.stripTop}px` }}>The rest of the family</p>}
        <canvas ref={canvas} class={over >= 0 ? 'tl-hit' : ''} aria-hidden="true" onPointerMove={(e) => { if (e.pointerType === 'mouse') setOn(under(e)) }} onPointerLeave={() => setOn(-1)} onClick={(e) => { const i = under(e); if (i >= 0) pick(bars[i].life.p.id) }} />
        {!risen && <div class="tl-keys" role="listbox" tabIndex={0} aria-label="Everybody, by when they were born" aria-activedescendant={`tl-at-${now}`} onKeyDown={key} onBlur={() => setOn(-1)} style={{ top: `${scene.stripTop}px` }}>
          <span class="sr" key={now} id={`tl-at-${now}`} role="option" aria-selected={now === mine} aria-setsize={order.length} aria-posinset={nowAt + 1}>{w > 0 && text(now)}</span>
        </div>}
        {over >= 0 && !scene.close.some((r) => r.life === bars[over].life) && <Tag bar={bars[over]} spot={scene.spots[over]} w={w} name={called(f, bars[over].life.p)} years={yearsOf(bars[over].life.p)} />}
        {w > 0 && <ol class="tl-close-family" aria-label={risen ? `${name} and close family, oldest first` : `A few people alive at the same time as ${name}, oldest first`}>
          {rows.map(({ r, ...x }, i) => <RowOf key={r.life.p.id} r={r} {...x} w={w} away={cut ? cut.free + cut.by - cut.from : Infinity} top={scene.top + scene.pitch * i} h={scene.pitch} open={person === r.life.p.id} onPress={() => pick(r.life.p.id)} />)}
        </ol>}
        {risen && scene.more > 0 && <button class="tl-link tl-rest" style={{ top: `${scene.top + scene.pitch * scene.close.length}px` }} onClick={() => openPerson(id)}><span>{scene.more} more in the family</span></button>}
      </div></div>
    </div>
  )
}

/** Words start where their line starts, and slide left only as far as they must to stay on the page. */
const slide = (b: Bar, w: number, pad: number) => ({ left: `${Math.max(0, b.x0)}px`, transform: `translateX(min(0px, calc(${w - Math.max(0, b.x0) + pad}px - 100%)))` })
/** Whoever is under the mouse, by name, with their line drawn over the crowd. */
function Tag({ bar, spot, w, name, years }: { bar: Bar; spot: Spot; w: number; name: string; years: string }) {
  return (
    <>
      <i class="tl-over" aria-hidden="true" style={{ left: `${bar.x0}px`, width: `${Math.max(3, bar.x1 - bar.x0)}px`, top: `${spot.y}px` }} />
      <span class="tl-tag" aria-hidden="true" style={{ ...slide(bar, w, 18), top: `${spot.y}px` }}><b class="dw-name">{name}</b>{years && <small>{years}</small>}</span>
    </>
  )
}
/** A name the open page would cut through, or cover, fades out. `away` is where the page starts. */
function RowOf({ r, bar, name, small, whole, side, w, away, top, h, open, onPress }: { r: Row; bar: Bar; name: string; small: string; whole: string; side: 'before' | 'after'; w: number; away: number; top: number; h: number; open: boolean; onPress(): void }) {
  const box = useRef<HTMLLIElement>(null), [gone, setGone] = useState(false)
  useLayoutEffect(() => { const b = box.current!.firstElementChild as HTMLElement; setGone(b.offsetLeft + b.offsetWidth > away) }, [away, name, small])
  return (
    <li ref={box} class={gone ? 'tl-cut' : undefined} inert={gone || undefined} style={{ top: `${top}px`, height: `${h}px` }}>
      <button class={r.word ? '' : 'tl-me'} aria-current={open ? 'true' : undefined} aria-label={whole} style={side === 'before' ? { right: `${w - bar.a + ROW.gap}px` } : { left: `${bar.z + ROW.gap}px` }} onClick={onPress}>
        <span><b class="dw-name">{name}</b>{small && <small>{small}</small>}</span>
      </button>
    </li>
  )
}
