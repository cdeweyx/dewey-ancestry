import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family, Step as Kin } from '../../data/family.ts'
import type { Label, Person } from '../../data/types.ts'
import { firstName, fromTo, middleName, nameFor } from '../../data/words.ts'
import { tidy } from '../../ui/bits.tsx'
import { fitOf } from '../../ui/fit.ts'
import { piecesOf, surenessOf, type Cut, type Screen, type StoryPicture } from './story.ts'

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
/** On a computer a picture fills the column or half of it (`fitOf`). The cover may be a little taller. */
export const fits = (c: Cut, tall = 400) => fitOf(c.w, c.h, c.max < c.w ? c.max : null, tall)
/** A few words can be larger, but never as large as the chapter's title. */
const FEW = 8
export const isFew = (t: string) => piecesOf(t).map((x) => (typeof x === 'string' ? x : x.name)).join('').split(/\s+/).filter(Boolean).length <= FEW

/** A small old photo has too few pixels to fill a phone, so they all share one width. */
const SMALL = { under: 600, width: 240 }

/** One picture, at its own shape and never past its own size. It's fetched about a screen ahead, and its place is held in its own color. */
export function Shot({ pic, small, first, bare, onOpen }: { pic: StoryPicture; small: boolean; first?: boolean; /** edge to edge, with no white edge of its own */ bare?: boolean; onOpen: (() => void) | null }) {
  const c = small ? pic.phone : pic.wide, fit = small ? null : fits(c, first ? 505 : 400), old = small && !first && pic.kind === 'Photo' && c.max < SMALL.under, box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(!!first), [bad, setBad] = useState(false)
  useEffect(() => near ? undefined : whenNear(box.current!, () => setNear(true)), [near])
  const print = bare ? 'su-frame' : 'su-frame dw-print', inside = (
    <span class="su-place">{bad ? <span class="su-lost">The picture didn’t load</span>
      : near && <img alt={tidy(pic.alt)} src={biggest(c)} srcset={srcset(c)} sizes={fit ? `${fit.width}px` : old ? `${SMALL.width}px` : '100vw'} width={c.w} height={c.h} decoding="async" fetchpriority={first ? 'high' : undefined} draggable={false} onError={() => setBad(true)} />}{c.mark && !bad && <i class="dw-mark" aria-hidden="true" style={{ left: pc(c.mark[0]), top: pc(c.mark[1]), width: pc(c.mark[2]), height: pc(c.mark[3]) }} />}</span>
  )
  return (
    <div class="su-shot" ref={box} style={{ '--ratio': c.w / c.h, '--most': `${old ? Math.min(SMALL.width, c.max) : fit?.own ?? c.max}px`, '--own': pic.own.join(' ') }}>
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
  const all = piecesOf(tidy(text)), last = all[all.length - 1], end = label && typeof last === 'string' ? last.match(/\S{1,20}$/)?.[0] ?? '' : ''   // the last word goes with the label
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
  const from = kind === 'From the time' || kind === 'Drawing' ? kind : ''
  if (!ink?.length && !caption && !from) return null
  return <p class="su-note dw-small">{ink?.map((x) => <span key={x} class="su-reads">{tidy(x)}</span>)}{caption && <span>{tidy(caption)}</span>}{from && from !== caption && <span class="dw-quiet">{from}</span>}</p>
}

/** How the people in a chapter lead to the family now: one name a generation, joined by the family's red line. */
export function Down({ f, line, screens, at, onPerson }: { f: Family; line: Kin[]; screens: Screen[]; at: string; onPerson(id: string): void }) {
  if (line.length < 2) return null
  const sure = surenessOf(line, screens), from = line[0].person
  // Two people with one first name and different last names get both, so nobody takes one for the other.
  const twice = (p: Person) => !!firstName(p) && line.some(({ person: q }) => q !== p && firstName(q) === firstName(p) && q.name.last !== p.name.last)
  const called = (p: Person) => (twice(p) ? '' : firstName(p)) || nameFor(f, p), says = twice(from) ? `From ${called(from)} to ${middleName(f)}` : fromTo(f, from)
  return (
    <div class="su-down">
      <p class="dw-small" aria-hidden="true">{says}</p>
      <ol role="list" aria-label={`${says}, parent to child`}>
        {line.map(({ person: p }) => (
          <li key={p.id}>
            <a class="dw-name" href={`${at}?person=${encodeURIComponent(p.id)}`} aria-label={nameFor(f, p)} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(p.id) }}>
              {called(p)}</a>
          </li>
        ))}
      </ol>
      {sure && sure !== 'On record' && <p class="su-least dw-small">{tidy(sure)}</p>}
    </div>
  )
}
