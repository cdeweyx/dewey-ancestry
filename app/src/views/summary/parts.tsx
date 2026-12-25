import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { tidy } from '../../ui/bits.tsx'
import { piecesOf, type Cut, type Screen, type StoryPicture } from './story.ts'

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

export const srcset = (c: Cut) => c.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')
export const biggest = (c: Cut) => c.sizes[c.sizes.length - 1].src
export const shapeOf = (c: Cut) => (c.w / c.h >= 3 ? 'strip' : c.w / c.h >= 1.15 ? 'wide' : 'tall')

/** One picture, at its own shape and never past its own size. It's fetched about a screen ahead, and its place is held in its own color. */
export function Shot({ pic, small, first, onOpen }: { pic: StoryPicture; small: boolean; first?: boolean; onOpen: (() => void) | null }) {
  const c = small ? pic.phone : pic.wide, box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(!!first), [bad, setBad] = useState(false)
  useEffect(() => near ? undefined : whenNear(box.current!, () => setNear(true)), [near])
  const print = small ? 'frame' : 'frame dw-print', inside = (
    <span class="place">{bad ? <span class="lost">The picture didn’t load</span>
      : near && <img alt={tidy(pic.alt)} src={biggest(c)} srcset={srcset(c)} sizes={small ? '100vw' : `min(${c.max}px, 76vw)`} width={c.w} height={c.h} decoding="async" fetchpriority={first ? 'high' : undefined} draggable={false} onError={() => setBad(true)} />}</span>
  )
  return (
    <div class="shot" ref={box} style={{ '--ratio': c.w / c.h, '--most': `${c.max}px`, '--own': pic.own.join(' ') }}>
      {onOpen && !bad ? <button class={print} data-pic={pic.id} aria-label={`Open the picture: ${tidy(pic.alt || pic.title)}`} onClick={onOpen}>{inside}</button> : <div class={print}>{inside}</div>}
    </div>
  )
}

/** The words, with the names in them as links to those people. */
export function Words({ f, text, at, onPerson, big }: { f: Family; text: string; at: string; onPerson: ((id: string) => void) | null; big?: boolean }) {
  if (!text) return null
  return (
    <p class={big ? 'words big dw-part' : 'words dw-story'}>
      {piecesOf(tidy(text)).map((x) => typeof x === 'string' ? x : !onPerson || !f.get(x.id) ? x.name
        : <a class="dw-link" href={`${at}?person=${encodeURIComponent(x.id)}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onPerson(x.id) }}>{x.name}</a>)}
    </p>
  )
}

export const Ink = ({ lines }: { lines?: string[] }) => lines?.length ? <p class="ink dw-part">{lines.map((x) => <span key={x}>{tidy(x)}</span>)}</p> : null

/** What the picture is, and how sure we are of the words. One quiet line. */
export function Note({ screen, caption, kind }: { screen: Screen; caption?: string; kind?: string }) {
  const from = kind === 'From the time' || kind === 'Drawing' ? kind : ''
  if (!caption && !screen.label && !from) return null
  return <p class="note dw-small">{caption && <span>{tidy(caption)}</span>}{from && from !== caption && <span>{from}</span>}{screen.label && <span class="dw-quiet">{tidy(screen.label)}</span>}</p>
}
