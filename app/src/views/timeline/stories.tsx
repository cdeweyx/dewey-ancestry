import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { lifespan, nameFor } from '../../data/family.ts'
import { Picture, Truth, altFor, faceOf, picName, tidy } from '../../ui/bits.tsx'
import type { Person } from '../../data/types.ts'
import { Icon } from '../../ui/icons.tsx'
import { PictureRow } from '../../ui/picture-row.tsx'
import type { ViewProps } from '../view.ts'
import { Chain } from './chain.tsx'
import { frameFor, type Moment } from './moments.ts'
import { Years } from './choice.tsx'

type Props = Pick<ViewProps, 'f' | 'openPerson' | 'openPicture' | 'still' | 'person' | 'setPath'> & { moments: Moment[]; /** a moment's id or a year, from the address */ at: string | null }
const boxOf = (el: Element) => el.closest<HTMLElement>('.view-in')!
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
export function Stories({ f, moments, at, setPath, openPerson, openPicture, still, person }: Props) {
  const list = useRef<HTMLOListElement>(null), [now, setNow] = useState(0)
  const hundreds = [...new Set(moments.map((m) => Math.floor(m.year / 100) * 100))]
  // The moment crossing the middle of the screen is the one you're at. The browser says when that changes, so scrolling costs nothing.
  useEffect(() => {
    const el = list.current!
    const o = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { const i = Number((e.target as HTMLElement).dataset.i); setNow(i); seen = moments[i].id } }, { root: boxOf(el), rootMargin: '-45% 0px -54% 0px' })
    for (const li of el.children) o.observe(li)
    return () => o.disconnect()
  }, [moments])
  const to = (i: number, behavior: ScrollBehavior) => list.current?.children[i]?.scrollIntoView({ behavior, block: 'start' })
  // An address with a moment in it opens there, and coming back from Lives returns to the last one, unless this page was already scrolled somewhere.
  useEffect(() => { const i = findMoment(moments, at ?? seen); if (i >= 0 && boxOf(list.current!).scrollTop < 1) to(i, 'instant') }, [])
  return (
    <>
      <ol class="tl-stories" ref={list}>{moments.map((m, i) => <li key={m.id} data-i={i}><One m={m} f={f} moments={moments} person={person} openPerson={openPerson} openPicture={openPicture} /></li>)}</ol>
      <Years jumps={hundreds.map((y) => ({ year: y, say: String(y) }))} now={moments[now] ? Math.floor(moments[now].year / 100) * 100 : null} onJump={(y) => { setPath([String(y)], 'replace'); to(findMoment(moments, String(y)), still ? 'instant' : 'smooth') }} away={!!person} />
    </>
  )
}

/** Whether the rows have been opened in this visit. The first time they open at the latest end, since up is back in time. After that the frame finds the spot. */
let opened = false
/** On a phone: a row for each moment, and a press opens it. */
export function Rows({ f, moments, at, start, setPath, openPerson, openPicture, person }: Props & Pick<ViewProps, 'start'>) {
  const list = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null), i = findMoment(moments, at), m = moments[i]
  const stepped = useRef(false), was = useRef<string | null>(null)
  // The frame puts the scroll back first, for Back and Forward. This runs right after it, before anything is drawn.
  useLayoutEffect(() => {
    const box = boxOf(list.current!)
    if (m) { box.scrollTop = 0; was.current = m.id; opened = true; queueMicrotask(() => title.current?.focus({ preventScroll: true })); return }
    queueMicrotask(() => {
      if (!list.current) return
      const back = was.current && list.current!.querySelector<HTMLElement>(`[data-id="${CSS.escape(was.current)}"] button`)
      if (!opened) box.scrollTop = box.scrollHeight
      if (back) { back.scrollIntoView({ block: 'nearest' }); back.focus({ preventScroll: true }) }
      opened = true; was.current = null
    })
  }, [m?.id])
  // Pressing the lit word goes back to how this opens, which is the latest end. The frame has just scrolled to the top.
  const began = useRef(start)
  useEffect(() => { if (began.current === start) return; began.current = start; const box = boxOf(list.current!); box.scrollTop = box.scrollHeight }, [start])
  if (m) {
    const next = moments[i + 1] ?? null, open = (x: Moment) => setPath([x.id], stepped.current ? 'replace' : 'step')
    const close = () => { if (stepped.current) { stepped.current = false; history.back() } else setPath([], 'replace') }
    return (
      <div class="tl-page" ref={list}>
        <button class="tl-close dw-glass dw-tap" aria-label="Close and go back to the timeline" onClick={close}><Icon name="close" /></button>
        <One m={m} f={f} moments={moments} small person={person} openPerson={openPerson} openPicture={openPicture} heading={title} />
        {next && <div class="tl-next"><PictureRow title={next.title} under={under(next)} pic={next.pic} stand={String(next.year)} onPress={() => open(next)} /></div>}
      </div>
    )
  }
  return <div class="tl-rows" ref={list}><ol>{moments.map((x) => <li key={x.id} data-id={x.id}><PictureRow title={x.title} under={under(x)} pic={x.pic} stand={String(x.year)} onPress={() => { stepped.current = true; setPath([x.id]) }} /></li>)}</ol></div>
}
/** The year is said once: here, or where the picture would be. */
const under = (m: Moment) => [m.pic ? m.year : '', m.place].filter(Boolean).join(', ')
/** Two people in these moments can have the same name, so then each has their years. */
const twins = (moments: Moment[], f: Props['f'], p: Person) => (!p.living || !!p.born) && moments.some((m) => m.people.some((q) => q !== p && nameFor(f, q) === nameFor(f, p)))

interface OneProps extends Pick<Props, 'f' | 'moments' | 'person' | 'openPerson' | 'openPicture'> { m: Moment; small?: boolean; heading?: preact.Ref<HTMLHeadingElement> }
function One({ m, f, moments, small = false, person, openPerson, openPicture, heading }: OneProps) {
  const w = m.pic && frameFor(m.pic, small), x = m.pic && w?.cut ? { ...m.pic, sizes: w.cut } : m.pic
  const see = () => { const all = [...new Set(moments.flatMap((k) => k.pic ?? []))]; openPicture(all, all.indexOf(m.pic!)) }
  return (
    <article class={`tl-one ${w ? `tl-${w.how}` : m.chain ? 'tl-wide' : 'tl-words'}${m.pic?.whole ? ' tl-whole' : ''}`}>
      {m.chain && <Chain f={f} links={m.chain} openPerson={openPerson} />}
      {m.pic && x && w && <figure style={{ '--ratio': w.ratio, '--at': w.at, ...(m.pic.max ? { maxWidth: `${m.pic.max}px` } : {}) }}>
        <button class="dw-print" data-pic={m.pic.id} onClick={see}><Picture pic={x} alt={altFor(m.pic)} width={small ? '100vw' : w.how === 'strip' ? '92vw' : w.how === 'small' ? '320px' : '58vw'} class="tl-pic" /></button>
        <figcaption>{tidy(m.from) || picName(m.pic)}</figcaption>
      </figure>}
      <div class="tl-say">
        <p class="tl-year"><span class="sr">{m.date}</span><span aria-hidden="true">{m.year}</span></p>
        <h2 ref={heading} tabIndex={-1}>{tidy(m.title)}</h2>
        <div class="tl-more">
          <p class="dw-story">{tidy(m.text)}</p>
          {m.label && m.label !== 'On record' && <p class="tl-label"><Truth label={m.label} /></p>}
          {m.people.length > 0 && <ul class="tl-who">{m.people.map((p) => <li key={p.id}><button aria-current={person === p.id ? 'true' : undefined} onClick={() => openPerson(p.id)}><span class="dw-name">{nameFor(f, p)}</span>{twins(moments, f, p) && <span class="dw-small">{lifespan(p)}</span>}<Round p={p} /></button></li>)}</ul>}
        </div>
      </div>
    </article>
  )
}
/** Somebody's small round picture, at the end of their row, only when there is one. */
const Round = ({ p }: { p: Person }) => { const face = faceOf(p)?.face; return face ? <span class="dw-round is-small"><img alt="" src={face[0].src} loading="lazy" decoding="async" draggable={false} /></span> : null }
