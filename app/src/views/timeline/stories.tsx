import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { lifespan } from '../../data/family.ts'
import { kinWord, nameFor } from '../../data/words.ts'
import { MEANS, Picture, Round, altFor, picName, tidy } from '../../ui/bits.tsx'
import type { Label, Person, Picture as Pic } from '../../data/types.ts'
import { Columns, PartOf, Print } from '../../ui/columns.tsx'
import { partOf } from '../../ui/fit.ts'
import { PictureRow, whole } from '../../ui/picture-row.tsx'
import type { ViewProps } from '../view.ts'
import { frameFor, lastWord, type Moment } from './moments.ts'
import { Years } from './years.tsx'
import { MomentSheet } from './sheet.tsx'
import { slideFor, useHold } from './room.ts'

type Props = Pick<ViewProps, 'f' | 'openPerson' | 'openPicture' | 'still' | 'person' | 'setPath' | 'lit' | 'inset'> & { moments: Moment[]; /** a moment's id or a year, from the address */ at: string | null }
const boxOf = (el: Element) => el.closest<HTMLElement>('.view-in')!
/** The one of these at the middle of the screen, or the last one above it. */
const atMiddle = (all: Iterable<Element>, box: HTMLElement) => { const y = box.getBoundingClientRect().top + box.clientHeight / 2; let last: Element | null = null; for (const el of all) { if (last && el.getBoundingClientRect().top > y) break; last = el } return last }
/** The moment an address means: its own id, or the first one from that year on. */
export const findMoment = (moments: Moment[], at: string | null) => {
  const own = moments.findIndex((m) => m.id === at)
  if (own >= 0 || !at || !/^\d{3,4}$/.test(at)) return own
  const from = moments.findIndex((m) => m.year >= Number(at))
  return from < 0 ? moments.length - 1 : from
}

/** The last moment on screen in this visit. */
let seen: string | null = null
/** On a computer: what happened, oldest first, one picture at a time. */
export function Stories({ f, moments, at, setPath, openPerson, openPicture, still, person, lit, inset }: Props) {
  const list = useRef<HTMLOListElement>(null), [now, setNow] = useState(0)
  const hundreds = [...new Set(moments.map((m) => Math.floor(m.year / 100) * 100))]
  // The moment crossing the middle of the screen is the one you're at. The browser says when that changes, so scrolling costs nothing.
  useEffect(() => {
    const el = list.current!
    const o = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const i = Number((e.target as HTMLElement).dataset.i); setNow(i); seen = moments[i].id } }, { root: boxOf(el), rootMargin: '-45% 0px -54% 0px' })
    for (const li of el.children) o.observe(li)
    return () => o.disconnect()
  }, [moments])
  // A far one starts a screen away, so the pictures in between are never fetched just to fly past.
  const to = (i: number, behavior: ScrollBehavior) => {
    const el = list.current?.children[i]; if (!el) return
    const box = boxOf(el), far = el.getBoundingClientRect().top - box.getBoundingClientRect().top, near = box.clientHeight
    if (behavior === 'smooth' && Math.abs(far) > near * 2) box.scrollTo({ top: box.scrollTop + far - Math.sign(far) * near, behavior: 'instant' })
    el.scrollIntoView({ behavior, block: 'start' })
  }
  // Somebody's page, or a search, takes the right side, and the stories make room for it.
  const hold = useHold(), pressed = useRef<Element | null>(null)
  useLayoutEffect(() => {
    const e = list.current!, box = boxOf(e)
    const seen = (li: Element | null) => { const r = li?.isConnected ? li.getBoundingClientRect() : null; return !!r && r.bottom > 0 && r.top < innerHeight }
    const spot = () => { const li = seen(pressed.current) ? pressed.current : atMiddle(e.children, box); return li && li.getBoundingClientRect().top < box.getBoundingClientRect().top ? li.querySelector('.tl-more') : li } // a tall one is held by its words, since its picture may get smaller
    const make = () => hold(box, spot, () => {
      e.style.removeProperty('--dw-columns-wide')
      const both = e.querySelector<HTMLElement>('.dw-columns')!, [names, story] = both.children as unknown as HTMLElement[], from = both.offsetLeft + names.offsetWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
      const { by, whole, wide } = slideFor({ edge: both.offsetLeft, from, to: from + story.offsetWidth }, inset.right ? innerWidth - inset.right - 24 : Infinity, 8 * rem)
      if (wide) e.style.setProperty('--dw-columns-wide', `${wide}px`)
      e.style.setProperty('--tl-slide', `${-by}px`); e.dataset.aside = by ? (whole ? 'whole' : 'story') : ''
    })
    make(); addEventListener('resize', make); return () => removeEventListener('resize', make)
  }, [inset.right, moments])
  // An address with a moment in it opens there, and coming back returns to the last one, unless this page was already scrolled somewhere.
  useEffect(() => { const i = findMoment(moments, at ?? seen); if (i >= 0 && boxOf(list.current!).scrollTop < 1) to(i, 'instant') }, [])
  return (
    <>
      <ol class="tl-stories dw-columns-room" ref={list} onClickCapture={(e) => { pressed.current = (e.target as Element).closest('li[data-i]') }}>{moments.map((m, i) => <li key={m.id} data-i={i} class={faded(m, lit)}><One m={m} f={f} moments={moments} person={person} openPerson={openPerson} openPicture={openPicture} /></li>)}</ol>
      <Years years={hundreds} now={moments[now] ? Math.floor(moments[now].year / 100) * 100 : null} onJump={(y) => { setPath([String(y)], 'replace'); to(findMoment(moments, String(y)), still ? 'instant' : 'smooth') }} away={!!person || inset.right > 0} />
    </>
  )
}

/** Whether the rows have been opened in this visit. The first time they open at the latest end, since up is back in time. After that the frame finds the spot. */
let opened = false
/** On a phone: a row for each moment, and a press opens it in a sheet over them. */
export function Rows({ f, moments, at, start, setPath, openPerson, openPicture, person, lit, inset, setSheet }: Props & Pick<ViewProps, 'start' | 'setSheet'>) {
  const list = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), m = moments[findMoment(moments, at)] ?? null
  const stepped = useRef(false), was = useRef<Moment | null>(null), fresh = useRef(true), [leaving, setLeaving] = useState<Moment | null>(null)
  const rowOf = (id: string) => list.current?.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)
  // Held sideways, a moment or somebody's page stands beside the rows, so they get narrower. The styles do that only there.
  const hold = useHold(), beside = !!m || inset.right > 0
  useLayoutEffect(() => {
    const e = list.current!, box = boxOf(e)
    hold(box, () => (m && rowOf(m.id)?.closest('li')) || atMiddle(e.querySelectorAll('li'), box), () => e.toggleAttribute('data-beside', beside))
  }, [beside])
  // The frame puts the scroll back first, for Back and Forward. This runs right after it, before anything is drawn.
  useLayoutEffect(() => {
    const old = was.current, first = fresh.current; was.current = m; fresh.current = false
    setLeaving(m ? null : old)
    queueMicrotask(() => {
      if (!list.current) return
      if (first && m) rowOf(m.id)?.scrollIntoView({ block: 'center' })
      else if (first && !opened) { const box = boxOf(list.current); box.scrollTop = box.scrollHeight }
      opened = true
      if (m) title.current?.focus({ preventScroll: true }); else if (old) rowOf(old.id)?.focus({ preventScroll: true })
    })
    if (m || !old) return
    const t = setTimeout(() => setLeaving(null), 320); return () => clearTimeout(t)
  }, [m?.id])
  // The frame dims the name and the two choices along with the rows.
  useEffect(() => { setSheet(!!m); return () => setSheet(false) }, [!!m])
  // Pressing the lit word goes back to how this opens, which is the latest end. The frame has just scrolled to the top.
  const began = useRef(start)
  useEffect(() => { if (began.current === start) return; began.current = start; const box = boxOf(list.current!); box.scrollTop = box.scrollHeight }, [start])
  const close = () => { if (stepped.current) { stepped.current = false; history.back() } else setPath([], 'replace') }
  const shown = m ?? leaving
  return (
    <>
      <div class="tl-rows" ref={list} inert={!!m || undefined}><ol>{moments.map((x) => <li key={x.id} data-id={x.id} class={faded(x, lit)}><PictureRow title={x.title} under={under(x)} pic={standsIn(x) ? null : x.pic} cut={x.small || null} made={x.cuts.small} stand={String(x.year)} onPress={() => { stepped.current = true; setPath([x.id]) }} /></li>)}</ol></div>
      {shown && <MomentSheet key={shown.id} label={tidy(shown.title)} year={shown.year} leaving={!m} covered={!!person} onClose={close}><One m={shown} f={f} moments={moments} small person={person} openPerson={openPerson} openPicture={openPicture} heading={title} /></MomentSheet>}
    </>
  )
}
/** While somebody is being looked for, the moments they aren't in step back. */
const faded = (m: Moment, lit: ViewProps['lit']) => (lit && !m.people.some((p) => lit.has(p.id)) ? 'tl-faded' : undefined)
/** A strip too thin to be cut this small says nothing, so the year stands there, as it does with no picture. */
const standsIn = (m: Moment) => !m.pic || m.small === false
/** The year is said once: here, or where the picture would be. How sure we are waits for the words it's about, since beside a title alone it reads as doubt about the title. */
const under = (m: Moment) => [standsIn(m) ? '' : m.year, m.near].filter(Boolean).join(', ')

interface OneProps extends Pick<Props, 'f' | 'moments' | 'person' | 'openPerson' | 'openPicture'> { m: Moment; small?: boolean; heading?: preact.Ref<HTMLHeadingElement> }
/** One moment. On a computer the year, the title and the people hold still beside the picture and the words. On a phone it all goes down one edge. */
function One({ m, f, moments, small = false, person, openPerson, openPicture, heading }: OneProps) {
  const [why, setWhy] = useState(false), [rest, last] = lastWord(tidy(m.text))
  const see = () => { const all = [...new Set(moments.flatMap((k) => k.pic ?? []))]; openPicture(all, all.indexOf(m.pic!)) }
  const lead = <>
    <p class="dw-year"><span class="sr">{m.date}</span><span aria-hidden="true">{m.year}</span></p>
    <h2 class="dw-part" ref={heading} tabIndex={-1}>{whole(tidy(m.title))}</h2>
  </>
  // Years stand beside a name only when somebody else in the same story has it too.
  const apart = (p: Person) => (m.people.some((q) => q !== p && nameFor(f, q) === nameFor(f, p)) ? lifespan(p) || kinWord(f, p) : '')
  const who = m.people.length > 0 && <ul class="tl-who">{m.people.map((p) => <li key={p.id}><button aria-current={person === p.id ? 'true' : undefined} onClick={() => openPerson(p.id)}><span class="tl-whom"><span class="dw-name">{nameFor(f, p)}</span>{apart(p) && <span class="dw-small">{apart(p)}</span>}</span><Round p={p} /></button></li>)}</ul>
  const seen = m.pic && (small ? <Shot m={m} pic={m.pic} onOpen={see} /> : <Print pic={m.pic} part={m.part} cut={m.cuts.part} mark={m.mark} alt={altFor(m.pic)} onOpen={see} />)
  const more = <p class="dw-story">{rest}<span class="tl-last">{last} {m.label && <Sure label={m.label} on={why} onPress={() => setWhy(!why)} />}</span></p>
  return small ? <article><div class="tl-lead">{lead}</div>{seen}<div class="tl-more">{more}{who}</div></article>
    : <article><Columns left={<>{lead}{who}</>}>{seen}<div class="tl-more">{more}</div></Columns></article>
}
/** How wide it's drawn: across a phone, or across the panel of one held sideways. */
const across = (part = 1) => `(max-height: 480px) and (min-width: 561px) ${Math.round(380 / part)}px, ${Math.round(92 / part)}vw`
/** A moment's picture on a phone, across the sheet, with what it is under it. A line too long for a phone comes in a few parts, one under the other. */
function Shot({ m, pic, onOpen }: { m: Moment; pic: Pic; onOpen(): void }) {
  const w = frameFor(pic), alt = altFor(pic)
  return (
    <figure style={{ '--ratio': w.ratio, '--at': w.at, ...(pic.max ? { maxWidth: `${pic.max}px` } : {}) }}>
      <button class="dw-print" data-pic={pic.id} onClick={onOpen}>{m.phone
        ? m.phone.map((p, i) => <span key={i} class="dw-columns-shown" style={{ ...(m.cuts.phone ? {} : partOf(p)), '--dw-ratio': (pic.width * p[2]) / (pic.height * p[3]) }}><PartOf pic={pic} part={p} cut={m.cuts.phone?.[i]} alt={i ? '' : alt} width={across} /></span>)
        : <Picture pic={w.cut ? { ...pic, sizes: w.cut } : pic} alt={alt} width={across()} class="tl-pic" />}</button>
      <figcaption>{tidy(m.brief) || picName(pic)}</figcaption>
    </figure>
  )
}
/** How sure we are, at the end of the words. A press says what that means. */
function Sure({ label, on, onPress }: { label: Label; on: boolean; onPress(): void }) {
  if (!MEANS[label]) return <span class="tl-sure"><span class="dw-small">{tidy(label)}</span></span>
  return <span class="tl-sure"><button aria-expanded={on} onClick={onPress}><span>{tidy(label)}</span></button><span class="tl-means" role="status">{on && MEANS[label]}</span></span>
}
