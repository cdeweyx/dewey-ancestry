import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family, Step as Kin } from '../../data/family.ts'
import type { Label, Person } from '../../data/types.ts'
import { firstName, fromTo, kindWord, middleName, nameFor, own } from '../../data/words.ts'
import { Round, tidy } from '../../ui/bits.tsx'
import { widthIn, type Room } from './room.ts'
import { doubtOf, meetOf, piecesOf, surenessOf, type Cut, type Screen, type StoryPicture } from './story.ts'

/** One watcher for every picture on the page. It says when one is about a screen away. */
let watch: { io: IntersectionObserver; root: Element; says: Map<Element, () => void> } | null = null
function whenNear(el: Element, say: () => void) {
  const root = el.closest('.v-summary')
  if (!root) { say(); return () => {} }
  if (watch?.root !== root) {
    watch?.io.disconnect()
    const says = new Map<Element, () => void>()
    watch = { root, says, io: new IntersectionObserver((all, io) => { for (const e of all) if (e.isIntersecting) { says.get(e.target)?.(); says.delete(e.target); io.unobserve(e.target) } }, { root, rootMargin: '120% 0px' }) }
  }
  const mine = watch
  mine.says.set(el, say); mine.io.observe(el)
  return () => { mine.says.delete(el); mine.io.unobserve(el) }
}

const pc = (n: number) => `${n * 100}%`
export const srcset = (c: Cut) => c.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')
export const biggest = (c: Cut) => c.sizes[c.sizes.length - 1].src
/** How a picture sits on a computer: a line of ink across the page, a big one across it, or beside its words. */
export const shapeOf = (c: Cut) => (c.w / c.h >= 3 ? 'strip' : c.w / c.h >= 1.6 && c.max >= 1000 ? 'wide' : 'side')
/** A few words can be larger, but never as large as the chapter's title. */
const FEW = 8
export const isFew = (t: string) => piecesOf(t).map((x) => (typeof x === 'string' ? x : x.name)).join('').split(/\s+/).filter(Boolean).length <= FEW

/** A small old photo has too few pixels to fill a phone, so they all share one width. */
const SMALL = { under: 600, width: 240 }

/** One picture, at its own shape and never past its own size. `sizes` and `srcset` come before `src`, or Safari fetches the biggest file as well. It's fetched about a screen ahead, and its place is held in its own color. */
export function Shot({ pic, small, room, first, half, bare, onOpen }: { pic: StoryPicture; small: boolean; room: Room; first?: boolean; /** one of two, side by side */ half?: boolean; /** edge to edge, with no white edge of its own */ bare?: boolean; onOpen: (() => void) | null }) {
  const c = small ? pic.phone : pic.wide, wide = small ? 0 : widthIn(c, { wide: half ? room.wide / 2 - 21 : room.wide, tall: first ? Math.min(590, room.h * .66) : room.tall }), old = small && !first && !half && pic.kind === 'Photo' && c.max < SMALL.under, box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(!!first), [bad, setBad] = useState(false)
  useEffect(() => near ? undefined : whenNear(box.current!, () => setNear(true)), [near])
  const print = bare ? 'su-frame' : 'su-frame dw-print', inside = (
    <span class="su-place">{bad ? <span class="su-lost">The picture didn’t load</span>
      : near && <img alt={tidy(pic.alt)} sizes={wide ? `${wide}px` : old ? `${SMALL.width}px` : half ? '50vw' : '100vw'} srcset={srcset(c)} src={biggest(c)} width={c.w} height={c.h} decoding="async" fetchpriority={first ? 'high' : undefined} draggable={false} onError={() => setBad(true)} />}{!bad && c.marks?.map((m) => <i key={m[1]} class="dw-mark" aria-hidden="true" style={{ left: pc(m[0]), top: pc(m[1]), width: pc(m[2]), height: pc(m[3]) }} />)}</span>
  )
  return (
    <div class="su-shot" ref={box} style={{ '--ratio': c.w / c.h, '--most': `${old ? Math.min(SMALL.width, c.max) : c.max}px`, '--own': pic.own.join(' ') }}>
      {onOpen && !bad ? <button class={print} data-pic={pic.id} aria-label={`Open the picture: ${tidy(pic.alt || pic.title)}`} onClick={onOpen}>{inside}</button> : <div class={print} {...(bad ? {} : { role: 'img', 'aria-label': tidy(pic.alt) })}>{inside}</div>}
    </div>
  )
}

/** A short word with a hyphen in it stays on one line. "Great-grandmother" is long enough to leave a hole, so it may break at its hyphen. */
const kept = (t: string) => t.split(/(\S*[\p{L}\d]-[\p{L}\d]\S*)/u).map((x, i) => i % 2 && x.length <= 20 && !/^great-/i.test(x) ? <span class="su-whole">{x}</span> : x)

/** The words, with the names in them as links to those people. How sure we are follows the last word, and pressing it says how we know. */
export function Words({ f, text, at, onPerson, big, label, source }: { f: Family; text: string; at: string; onPerson: ((id: string) => void) | null; big?: boolean; label?: Label; source?: string }) {
  const [on, set] = useState(false)
  if (!text) return null
  const all = piecesOf(tidy(text)), last = all[all.length - 1], end = label && typeof last === 'string' ? last.match(/\S{1,20}$/)?.[0].replace(/^great-/i, '') ?? '' : ''   // the last word goes with the label, and only the end of "great-grandfather", or the line above it is short
  if (end) all[all.length - 1] = (last as string).slice(0, -end.length)
  return (
    <>
      <p class={big || isFew(text) ? 'su-words su-big dw-part' : 'su-words dw-story'}>
        {all.map((x) => typeof x === 'string' ? kept(x) : !onPerson || !f.get(x.id) ? x.name
          : <a class="dw-link" href={`${at}?person=${encodeURIComponent(x.id)}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(x.id) }}>{x.name}</a>)}
        {label && <span class="su-whole">{end}{' '}{onPerson && source ? <button class="su-sure dw-small" aria-label={`${tidy(label)}. How we know`} aria-expanded={on} onClick={() => set(!on)}><span class="dw-link">{tidy(label)}</span></button> : <span class="su-sure dw-small">{tidy(label)}</span>}</span>}
      </p>
      {onPerson && source && <p class="su-how dw-small" hidden={!on}>{tidy(source)}</p>}
    </>
  )
}

export const Ink = ({ lines }: { lines?: string[] }) => lines?.length ? <p class="su-ink dw-part">{lines.map((x) => <span key={x}>{tidy(x)}</span>)}</p> : null

/** What the picture says and what it is, small and right under it. */
export function Note({ ink, caption, kind }: { ink?: string[]; caption?: string; kind?: string }) {
  const from = kind === 'From the time' || kind === 'Drawing' ? kindWord(kind) : ''
  if (!ink?.length && !caption && !from) return null
  return <p class="su-note dw-small">{ink?.map((x) => <span key={x} class="su-reads">{tidy(x)}</span>)}{caption && <span>{tidy(caption)}</span>}{from && from !== caption && <span class="dw-quiet">{from}</span>}</p>
}

/** Two people with one first name and different last names get both, so nobody takes one for the other. */
const caller = (f: Family, all: Kin[]) => {
  const twice = (p: Person) => !!firstName(p) && all.some(({ person: q }) => q !== p && firstName(q) === firstName(p) && q.name.last !== p.name.last)
  return (p: Person) => (twice(p) ? '' : firstName(p)) || nameFor(f, p)
}
interface Going { f: Family; at: string; /** Nothing to press in Full Screen, so there it's null */ onPerson: ((id: string) => void) | null }
const Name = ({ f, at, onPerson, p, children }: Going & { p: Person; children: ComponentChildren }) => onPerson
  ? <a class="dw-name" href={`${at}?person=${encodeURIComponent(p.id)}`} aria-label={nameFor(f, p)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(p.id) }}>{children}</a>
  : <span class="su-named dw-name">{children}</span>

/** The steps of one drawing. One that isn't on record is a broken line, and the first of each kind has its word beside it. A screen reader hears it with the child's name. */
function steps(called: (p: Person) => string) {
  const said = new Set<Label>()
  return {
    broken(from: Kin, to?: Kin) { const l = to && doubtOf(from, to); if (!l) return null; const first = !said.has(l); said.add(l); return <i class="su-unsure" aria-hidden="true">{first && <span class="dw-small">{tidy(l)}</span>}</i> },
    heard(from: Kin | undefined, to: Kin) { const l = from && doubtOf(from, to); return l ? <span class="su-heard">, {l === 'Probably' ? `probably ${own(called(from.person))} child` : `${own(called(from.person))} child: ${tidy(l)}`}</span> : null },
  }
}

/** How the people in a chapter lead to the family now: one name a generation, joined by the family's red line. */
export function Down({ lines, screens, tight, ...go }: Going & { lines: Kin[][]; screens: Screen[]; /** no room for two lines across */ tight: boolean }) {
  const { f } = go, meet = meetOf(lines), line = lines[0] ?? []
  if (meet) return <Meet {...go} {...meet} tight={tight} />
  if (line.length < 2) return null
  const called = caller(f, line), from = line[0].person, first = firstName(from), says = first && called(from) !== first ? `From ${called(from)} to ${middleName(f)}` : fromTo(f, from)
  const { broken, heard } = steps(called), doubt = surenessOf(line, screens)
  return (
    <div class="su-down">
      <p class="dw-small" aria-hidden="true">{says}</p>
      <ol role="list" aria-label={`${says}, parent to child`}>{line.map((x, i) => { const p = x.person, b = broken(x, line[i + 1]); return <li key={p.id} class={b ? 'is-unsure' : undefined}><Name {...go} p={p}>{called(p)}</Name>{heard(line[i - 1], x)}{b}</li> })}</ol>
      {doubt && <p class="su-least dw-small">{tidy(doubt)}</p>}
    </div>
  )
}

/** Longer than this and two lines don't fit across the column beside each other's end, so they run down instead. About an em a pair of letters, and two for the red between two names. */
const ACROSS = 23
/** Two lines that come together: one for each side of a couple, then their children. When their child is the end of the story, everyone they had is there, each with a round picture. */
export function Meet({ sides, on, tight, ...go }: Going & { sides: [Kin[], Kin[]]; on: Kin[]; tight?: boolean }) {
  const { f } = go, called = caller(f, [...sides.flat(), ...on]), child = on[0].person, [mine, theirs] = sides.map((s) => f.children(s[s.length - 1].person.id))
  const kids = on.length > 1 ? [child] : [child, ...mine.filter((p) => p !== child && theirs.includes(p))], rest = on.slice(1)
  const long = Math.max(...sides.map((s) => s.reduce((n, x) => n + called(x.person).length * .47 + 2.1, -2.1)))
  const { broken, heard } = steps(called), ends = sides.map((s) => s[s.length - 1]), loose = ends.map((x) => (doubtOf(x, on[0]) ? 'is-unsure' : undefined))
  const says = (l: Kin[]) => `From ${called(l[0].person)} to ${called(l[l.length - 1].person)}, parent to child`
  return (
    <div class="su-down su-met">
      <div class="su-meet" data-down={tight || long > ACROSS}>
        <div class="su-sides">{sides.map((s, i) => <ol key={i} role="list" aria-label={says(s)}>{s.map((x, n) => { const p = x.person, b = broken(x, s[n + 1]); return <li key={p.id} class={n === s.length - 1 ? loose[i] : b ? 'is-unsure' : undefined}><Name {...go} p={p}>{called(p)}</Name>{heard(s[n - 1], x)}{b}</li> })}</ol>)}</div>
        <svg class="su-join su-across" aria-hidden="true" viewBox="0 0 60 96" preserveAspectRatio="none"><path class={loose[0]} d="M0 24C30 24 30 48 60 48" /><path class={loose[1]} d="M0 72C30 72 30 48 60 48" /></svg>
        <svg class="su-join su-downward" aria-hidden="true" viewBox="0 0 100 60" preserveAspectRatio="none"><path class={loose[0]} d="M25 0C25 32 50 28 50 60" /><path class={loose[1]} d="M75 0C75 32 50 28 50 60" /></svg>
        <ul class="su-kids" role="list" aria-label={kids.length > 1 ? 'Their children' : 'Their child'}>{kids.map((p) => <li key={p.id}><Name {...go} p={p}>{!rest.length && <Round p={p} big />}<span>{called(p)}</span></Name>{p === child && ends.map((x) => heard(x, on[0]))}</li>)}</ul>
      </div>
      {rest.length > 0 && <ol class="su-rest" role="list" aria-label={says(rest)}>{rest.map((x, i) => { const p = x.person, b = broken(on[i], x); return <li key={p.id} class={b ? 'is-unsure' : undefined}>{b}<Name {...go} p={p}>{called(p)}</Name>{heard(on[i], x)}</li> })}</ol>}
    </div>
  )
}
