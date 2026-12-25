import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { tidy, Truth } from '../../ui/bits.tsx'
import { piecesOf, type Cut, type Screen, type StoryPicture } from './story.ts'

/** One watcher for each distance, shared by every picture on the page. */
const watchers = new Map<string, { io: IntersectionObserver; root: Element; says: Map<Element, () => void> }>()
function when(el: Element, margin: string, say: () => void) {
  const root = el.closest('.v-summary')
  if (!root) { say(); return () => {} }
  let w = watchers.get(margin)
  if (!w || w.root !== root) {
    w?.io.disconnect()
    const says = new Map<Element, () => void>()
    const io = new IntersectionObserver((all) => { for (const e of all) if (e.isIntersecting) { says.get(e.target)?.(); says.delete(e.target); io.unobserve(e.target) } }, { root, rootMargin: margin })
    w = { io, root, says }; watchers.set(margin, w)
  }
  const mine = w
  mine.says.set(el, say); mine.io.observe(el)
  return () => { mine.says.delete(el); mine.io.unobserve(el) }
}

export const srcset = (c: Cut) => c.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')
export const biggest = (c: Cut) => c.sizes[c.sizes.length - 1].src
export const shapeOf = (c: Cut) => (c.w / c.h >= 3 ? 'strip' : c.w / c.h >= 1.15 ? 'wide' : 'tall')

/** One picture, at its own shape and never past its own size. It's fetched a screen or so ahead, and settles once when it comes into sight. */
export function Shot({ pic, small, still, first, onOpen }: { pic: StoryPicture; small: boolean; still: boolean; first?: boolean; onOpen: (() => void) | null }) {
  const c = small ? pic.phone : pic.wide, box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(!!first), [seen, setSeen] = useState(!!first || still), [here, setHere] = useState(false), [bad, setBad] = useState(false)
  useEffect(() => near ? undefined : when(box.current!, '120% 0px', () => setNear(true)), [near])
  useEffect(() => seen ? undefined : when(box.current!, '-8% 0px', () => setSeen(true)), [seen])
  const img = bad
    ? <span class="lost">The picture didn’t load</span>
    : near && <img alt={tidy(pic.alt)} src={biggest(c)} srcset={srcset(c)} sizes={small ? '100vw' : `min(${c.max}px, 80vw)`} width={c.w} height={c.h} decoding="async" fetchpriority={first ? 'high' : undefined} draggable={false}
      ref={(x) => { if (x?.complete && x.naturalWidth) setHere(true) }} onLoad={() => setHere(true)} onError={() => setBad(true)} />
  return (
    <div class="shot" ref={box} data-in={(here && seen) || bad} style={{ '--ratio': c.w / c.h, '--most': `${c.max}px`, '--own': pic.own.join(' ') }}>
      {onOpen && !bad ? <button class="frame" data-pic={pic.id} aria-label={`Open the picture: ${tidy(pic.alt || pic.title)}`} onClick={onOpen}>{img}</button> : <div class="frame">{img}</div>}
    </div>
  )
}

/** The words, with the names in them as links to those people. */
export function Words({ f, text, at, onPerson, big }: { f: Family; text: string; at: string; onPerson: ((id: string) => void) | null; big?: boolean }) {
  if (!text) return null
  return (
    <p class={big ? 'words big' : 'words'}>
      {piecesOf(tidy(text)).map((x) => typeof x === 'string' ? x : !onPerson || !f.get(x.id) ? x.name
        : <a class="d-link" href={`${at}?person=${encodeURIComponent(x.id)}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(x.id) }}>{x.name}</a>)}
    </p>
  )
}

export const Ink = ({ lines }: { lines?: string[] }) => lines?.length ? <p class="ink">{lines.map((x) => <span key={x}>{tidy(x)}</span>)}</p> : null

/** What the picture is, and how sure we are of the words. One quiet line. */
export function Note({ screen, caption, kind }: { screen: Screen; caption?: string; kind?: string }) {
  const from = kind === 'From the time' || kind === 'Drawing' ? kind : ''
  if (!caption && !screen.label && !from) return null
  return <p class="note">{caption && <span>{tidy(caption)}</span>}{from && from !== caption && <span>{from}</span>}{screen.label && <Truth label={screen.label} />}</p>
}
