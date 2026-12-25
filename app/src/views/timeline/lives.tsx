import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { firstName, lifespan, type Family } from '../../data/family.ts'
import type { Person } from '../../data/types.ts'
import { nameFor, sureOfYears } from '../../data/words.ts'
import { truth } from '../../ui/person.tsx'
import type { ViewProps } from '../view.ts'
import { Crowd, nearest, type Spot } from './crowd.ts'
import { apart, besideOf, centuries, closeFamily, opensOn, pack, scaleFor, together, type Bar, type Kin, type Life } from './lives.ts'
import { LINE, REACH, ROW, ROW_MOST, SCALE_TOP, STRIP, THICK } from './look.ts'
import { Years } from './choice.tsx'

interface Props extends Pick<ViewProps, 'f' | 'setPath' | 'openPerson' | 'person' | 'still' | 'lit' | 'inset'> { lives: Life[]; at: Map<string, Life>; id: string; /** their close family has risen out of the crowd */ risen: boolean }
type Row = { life: Life; word: string; near: number }

const plainYears = (p: Person) => (p.living && !p.born ? '' : lifespan(p))
/** Somebody's years, and how sure we are of them when no record gives them: "1822 to 1896, Probably". Never on a living person. */
const yearsOf = (p: Person) => { const sure = p.living ? '' : truth(sureOfYears(p)); return [plainYears(p), sure].filter(Boolean).join(', ') }
/** The path to somebody in this half of the view. */
export const livesPath = (id: string, risen = false) => ['lives', id, ...(risen ? ['family'] : [])]

/** Everybody as one thin line on a fixed scale of years, with one person picked and everybody alive at the same time dark. A computer only. */
export function Lives({ f, lives, at, id, risen, setPath, openPerson, person, still, lit, inset }: Props) {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), crowd = useRef<Crowd | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0, rem: 17 })
  const [on, setOn] = useState<number>(-1) // the line under the mouse, or the one the arrow keys are at
  const me = at.get(id)!, name = nameFor(f, me.p)

  useLayoutEffect(() => {
    const el = stage.current!, read = () => setSize((was) => { const w = el.clientWidth, h = el.clientHeight, rem = parseFloat(getComputedStyle(document.documentElement).fontSize); return was.w === w && was.h === h && was.rem === rem ? was : { w, h, rem } })
    crowd.current = new Crowd(canvas.current!, LINE.dots)
    read(); const o = new ResizeObserver(read); o.observe(el)
    return () => { o.disconnect(); crowd.current?.stop() }
  }, [])

  const { w, h, rem } = size
  const drawn = useMemo(() => { const scale = scaleFor(lives, w, undefined, [LINE.dots + 2, 2]); return { scale, ...pack(lives, scale, LINE) } }, [lives, w])
  const { scale, bars, rows } = drawn
  const scene = useMemo(() => {
    const stripH = Math.min(STRIP.most, Math.max(STRIP.least, h * STRIP.share)), top = SCALE_TOP * (rem / 17), all = h - stripH - STRIP.gap - top, least = ROW.least * (rem / 17)
    const kin = risen ? closeFamily(f, at, id) : [], room = (kin.length + 1) * least > all ? all - ROW.more * (rem / 17) : all, fits = Math.max(1, Math.floor(room / least) - 1)
    const close: Row[] = risen ? [{ life: me, word: '', near: 0 }, ...kin.slice(0, fits)].sort((a, b) => a.life.from - b.life.from || a.near - b.near) : []
    const pitch = Math.min(ROW.most * (rem / 17), room / Math.max(1, close.length)), rowOf = new Map(close.map((r, i) => [r.life.p.id, top + pitch * (i + 0.5)]))
    const from = risen ? h - stripH : top, step = Math.min(ROW_MOST, (h - from - 4) / Math.max(1, rows)), thick = Math.min(THICK.crowd, Math.max(0.75, step * 0.56))
    const spots = bars.map((b): Spot => {
      const own = rowOf.get(b.life.p.id), shade = b.life === me ? 2 : (lit ? lit.has(b.life.p.id) : together(me, b.life)) ? 1 : 0 // while somebody is being looked for, it's whoever matches
      return own !== undefined ? { y: own, h: shade === 2 ? THICK.picked : THICK.row, shade: shade || 1, open: 1 } : { y: from + step * (b.row + 0.5), h: shade === 2 ? Math.max(THICK.row, thick * 1.4) : thick, shade, open: b.life.guess ? 1 : 0 }
    })
    return { close, pitch, top, spots, stripTop: h - stripH, more: Math.max(0, kin.length - fits) }
  }, [drawn, h, rem, id, risen, f, at, lit])

  // The first drawing is simply there. After that, lines go from wherever they are.
  const was = useRef<{ bars: Bar[]; w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    if (!w || !h) return
    const c = crowd.current!, resized = !was.current || was.current.w !== w || was.current.h !== h
    c.size(w, h); c.go(bars, scene.spots, !still && !resized)
    was.current = { bars, w, h }
  }, [scene, still])

  const mine = bars.findIndex((b) => b.life === me), over = on >= 0 && on < bars.length && on !== mine ? on : -1
  const pick = (who: string) => { setOn(-1); if (who === id && risen) openPerson(who); else setPath(livesPath(who, true)) }
  const under = (e: MouseEvent) => { const r = canvas.current!.getBoundingClientRect(); return nearest(bars, scene.spots, e.clientX - r.left, e.clientY - r.top, REACH) }
  const down = () => setPath(livesPath(id))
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
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(bars[now].life.p.id) }
  }

  const thisYear = new Date().getFullYear(), recent = Math.floor(thisYear / 100) * 100
  const hundreds = centuries(scale).filter((y) => y < recent && lives.some((l) => !l.guess && l.from < y + 100 && l.to >= y))
  const middle = (me.from + me.to) / 2
  const jump = (y: number) => { const to = y === thisYear ? at.get('you') : opensOn(lives.filter((l) => l.p.back !== null && !l.guess && (l.from + l.to) / 2 >= y && (l.from + l.to) / 2 < y + 100)) ?? opensOn(lives.filter((l) => l.from < y + 100 && l.to >= y)); if (to) { setOn(-1); setPath(livesPath(to.p.id, risen)) } }
  const text = (i: number) => { const p = bars[i].life.p; return `${nameFor(f, p)}, ${yearsOf(p) || 'living'}` }

  return (
    <div class="tl-lives">
      <header class="tl-head">
        {risen
          ? <><h2 aria-live="polite"><button onClick={() => openPerson(id)}><span>{name}</span></button> and close family</h2><button class="tl-link" onClick={down}><span>Everyone</span></button></>
          : <h2 aria-live="polite">Alive at the same time as <button onClick={() => pick(id)}><span>{name}</span></button></h2>}
      </header>
      <div class="tl-stage" ref={stage}>
        <div class={`tl-scale${risen ? ' tl-plain' : ''}`} aria-hidden="true">{centuries(scale).map((y) => <span key={y} style={{ left: `${scale.x(y)}px` }}>{y}</span>)}</div>
        {risen && <i class="tl-band" aria-hidden="true" style={{ left: `${bars[mine].x0}px`, width: `${bars[mine].x1 - bars[mine].x0}px`, top: `${scene.top}px` }} />}
        <canvas ref={canvas} class={over >= 0 ? 'tl-hit' : ''} aria-hidden="true" onPointerMove={(e) => { if (e.pointerType === 'mouse') setOn(under(e)) }} onPointerLeave={() => setOn(-1)} onClick={(e) => { const i = under(e); if (i >= 0) pick(bars[i].life.p.id) }} />
        <div class="tl-keys" role="listbox" tabIndex={0} aria-label="Everybody, by when they were born" aria-activedescendant="tl-now" onKeyDown={key} onBlur={() => setOn(-1)} style={risen ? { top: `${scene.stripTop}px` } : undefined}>
          <span class="sr" id="tl-now" role="option" aria-selected={now === mine} aria-setsize={order.length} aria-posinset={nowAt + 1}>{w > 0 && text(now)}</span>
        </div>
        {!risen && w > 0 && <Tag bar={bars[mine]} spot={scene.spots[mine]} w={w} name={name} years={yearsOf(me.p)} picked />}
        {over >= 0 && !scene.close.some((r) => r.life === bars[over].life) && <Tag bar={bars[over]} spot={scene.spots[over]} w={w} name={nameFor(f, bars[over].life.p)} years={yearsOf(bars[over].life.p)} />}
        {risen && w > 0 && <ol class="tl-close-family" aria-label={`${name} and close family, oldest first`}>
          {scene.close.map((r, i) => <RowOf key={r.life.p.id} f={f} r={r} me={me.p} bar={bars.find((b) => b.life === r.life)!} w={w} want={(bars[mine].x0 + bars[mine].x1) / 2 > w / 2 ? 'before' : 'after'} rem={rem} top={scene.top + scene.pitch * i} h={scene.pitch} open={person === r.life.p.id} onPress={() => pick(r.life.p.id)} />)}
        </ol>}
        {risen && scene.more > 0 && <button class="tl-link tl-rest" style={{ top: `${scene.top + scene.pitch * scene.close.length}px` }} onClick={() => openPerson(id)}><span>{scene.more} more in the family</span></button>}
      </div>
      <Years jumps={[...hundreds.map((y) => ({ year: y, say: String(y) })), ...(at.has('you') ? [{ year: thisYear, say: 'Today' }] : [])]} now={id === 'you' || middle >= recent ? thisYear : Math.floor(middle / 100) * 100} away={!!person || inset.right > 0} onJump={jump} />
    </div>
  )
}

/** Words start where their line starts, and slide left only as far as they must to stay on the page. */
const slide = (b: Bar, w: number, pad: number) => ({ left: `${Math.max(0, b.x0)}px`, transform: `translateX(min(0px, calc(${w - Math.max(0, b.x0) + pad}px - 100%)))` })
function Tag({ bar, spot, w, name, years, picked }: { bar: Bar; spot: Spot; w: number; name: string; years: string; picked?: boolean }) {
  return (
    <>
      {!picked && <i class="tl-over" aria-hidden="true" style={{ left: `${bar.x0}px`, width: `${Math.max(3, bar.x1 - bar.x0)}px`, top: `${spot.y}px` }} />}
      <span class={`tl-tag${picked ? ' tl-picked' : ''}`} aria-hidden="true" style={{ ...slide(bar, w, 18), top: `${spot.y}px` }}><b class="dw-name">{name}</b>{years && <small>{years}</small>}</span>
    </>
  )
}
function RowOf({ f, r, me, bar, w, want, rem, top, h, open, onPress }: { f: Family; r: Row; me: Person; bar: Bar; w: number; want: 'before' | 'after'; rem: number; top: number; h: number; open: boolean; onPress(): void }) {
  const p = r.life.p, far = r.word ? apart(f, r as Kin, me, firstName(me) || nameFor(f, me)) : ''
  const small = !r.word ? yearsOf(p) : [r.word, far || plainYears(p)].filter(Boolean).join(', ').replace(/, ([A-Z])/, (_, c: string) => `, ${c.toLowerCase()}`)
  const long = (nameFor(f, p).length * (r.word ? 10.5 : 13.5) + small.length * 7.8 + 9) * (rem / 17) + ROW.gap, before = besideOf(bar, w, long, want) === 'before'
  return (
    <li style={{ top: `${top}px`, height: `${h}px` }}>
      <button class={r.word ? '' : 'tl-me'} aria-current={open ? 'true' : undefined} style={before ? { right: `${w - bar.a + ROW.gap}px` } : { left: `${bar.z + ROW.gap}px` }} onClick={onPress}>
        <span><b class="dw-name">{nameFor(f, p)}</b><small>{small}</small></span>
      </button>
    </li>
  )
}
