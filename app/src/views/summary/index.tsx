import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { tidy } from '../../ui/bits.tsx'
import type { ViewProps } from '../view.ts'
import '../../ui/columns.tsx'
import { Down, Ink, Note, shapeOf, Shot, Words } from './parts.tsx'
import { Present } from './present.tsx'
import { isBeside, slideFor, useRoom, type Room } from './room.ts'
import { renew } from '../../news.ts'
import { hasAny, linesOf, loadStory, stepsOf, storyHere, type Chapter, type Screen, type StoryPicture } from './story.ts'
import './summary.css'

/** The family's story, top to bottom: a cover, then a few years, each with two or three pictures and a few words. */
export default function Summary(props: ViewProps) {
  const { f, base, heading, path, setPath, openPerson, openPicture, small, still, lit, person, inset } = props
  const [story, setStory] = useState(() => storyHere(base)), [bad, setBad] = useState(false), [tryNo, setTry] = useState(0)
  const page = useRef<HTMLDivElement>(null), [now, setNow] = useState<string | null>(null)
  useEffect(() => {
    if (!base || story) return
    let gone = false
    setBad(false); loadStory(base).then((s) => { if (!gone) setStory(s) }, async (e) => { console.warn('The story did not load:', e); if (await renew()) return; if (!gone) setBad(true) })
    return () => { gone = true }
  }, [base, tryNo])

  const whole = useMemo(() => { const m = new Map<string, Picture>(); for (const p of [...f.people, ...f.beside]) for (const x of [...p.pictures, ...(p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])]) if (!m.has(x.id)) m.set(x.id, x); return m }, [f])
  const pictureOf = (p: StoryPicture) => whole.get((!small && p.wide.page) || p.id) ?? whole.get(p.id)
  // The arrows go through the story's pictures, in the order it's told.
  const all = useMemo(() => [...new Set([story?.cover, ...(story?.chapters ?? []).flatMap((c) => c.screens.flatMap((s) => [s.pic, s.also?.pic]))].flatMap((p) => (p && pictureOf(p)) || []))], [story, whole, small])
  const open = (p: StoryPicture) => { const x = pictureOf(p); return x ? () => openPicture(all, all.indexOf(x)) : null }
  const [years, setYears] = useState<number>(), room = useRoom(years), pressed = useRef<Element | null>(null)

  // Somebody's page, or a search, takes the right side. The story slides left out from under it, at its own size, and the year it slides over fades out. Nothing moves up or down,
  // so the name that was pressed stays at its height. A window with no room for that gets a narrower column, and then the page scrolls to keep that name where it was.
  useLayoutEffect(() => {
    if (small) return
    const e = page.current!, { by, wide } = slideFor(room, inset.right), high = () => pressed.current?.isConnected ? pressed.current.getBoundingClientRect().top : 0, was = high()
    if (wide) e.style.setProperty('--dw-columns-wide', `${wide}px`); else e.style.removeProperty('--dw-columns-wide')
    e.style.setProperty('--slide', `${-by}px`); e.dataset.aside = String(by > 44)
    const moved = high() - was; if (moved) box().scrollTop += moved
  }, [inset.right, room, small])
  const showing = path[0] === 'show', chapter = story?.chapters.find((c) => c.id === path[0]) ?? null
  const at = `#/summary${chapter ? `/${chapter.id}` : ''}`

  const box = () => page.current!.closest('.v-summary')!
  const jump = (id: string, focus = false) => {
    const el = page.current?.querySelector<HTMLElement>(`[data-chapter="${id}"]`)
    if (!el) return
    const to = small ? el.querySelector('h2')! : el // on a phone the room over the year is part of the chapter
    box().scrollTop += to.getBoundingClientRect().top - box().getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
    if (focus) el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }
  // A link to a year starts there. Coming back finds the page where it was left, which the frame has already done by now.
  useEffect(() => { if (chapter && box().scrollTop < 2) jump(chapter.id) }, [story, chapter?.id])

  // A year pressed is a new step first and a scroll after, so Back still knows how far down the last one was.
  const goal = useRef<string | null>(null)
  const visit = (id: string) => { if (id === path[0]) return jump(id, true); goal.current = id; setPath([id]) }
  useLayoutEffect(() => { if (goal.current && goal.current === chapter?.id) jump(chapter.id, true); goal.current = null }, [chapter?.id])

  // The year being read is whichever chapter crosses a line a little above the middle.
  useEffect(() => {
    if (!story || small) return
    const on = new Set<string>(), io = new IntersectionObserver((all) => {
      for (const e of all) { const id = (e.target as HTMLElement).dataset.chapter!; if (e.isIntersecting) on.add(id); else on.delete(id) }
      setNow(story.chapters.find((c) => on.has(c.id))?.id ?? null)
    }, { root: box(), rootMargin: '-42% 0px -58% 0px' })
    for (const x of page.current!.querySelectorAll('[data-chapter]')) io.observe(x)
    return () => io.disconnect()
  }, [story, small])

  // The showing gives the focus back: to the year it was left at, or to the button that opened it.
  const shown = useRef(showing)
  useEffect(() => { if (shown.current && !showing) page.current?.querySelector<HTMLElement>(chapter ? `[data-chapter="${chapter.id}"] h2` : '.su-present')?.focus({ preventScroll: true }); shown.current = showing }, [showing])

  const present = () => { const go = () => setPath(['show', '1']); (document.documentElement.requestFullscreen?.() ?? Promise.resolve()).then(go, go) }
  const title = story?.title || f.site.title, longest = Math.max(...tidy(title).split(/[\s-]+/).map((w) => w.length + 1))
  // The words come first on a computer, where they hold still beside the picture, and after it on a phone.
  const front = story?.cover && <div>
    <Shot key={`${small}`} pic={story.cover} small={small} room={room} first bare={small} onOpen={open(story.cover)} />
    {story.cover.caption && <p class="su-note su-of-cover dw-small">{tidy(story.cover.caption)}</p>}
  </div>
  return (
    <div class={small ? 'su-page dw' : 'su-page dw dw-columns-room'} ref={page} data-small={small} style={years ? { '--su-years': `${years}px` } : undefined} onClickCapture={(e) => { pressed.current = (e.target as Element).closest('a') }}>
      <header data-faces={!!story?.cover?.faces} class={`su-cover${small ? '' : ' dw-columns'}${story?.cover ? ` is-${shapeOf(small ? story.cover.phone : story.cover.wide)}` : ''}`}>
        {small && front}
        <div class="su-cover-words">
          <h1 class="dw-person" ref={heading} tabIndex={-1} style={{ '--longest': longest }}>{tidy(title)}</h1>
          {story?.opening && <p class="su-opening dw-story">{tidy(story.opening)}</p>}
          {story && !small && <button class="su-present dw-glass dw-name" onClick={present}>Full Screen</button>}
          {bad && <div role="alert"><p>The story didn’t load.</p><button class="su-present dw-glass dw-name" onClick={() => { page.current?.querySelector<HTMLElement>('h1')?.focus(); setTry(tryNo + 1) }}>Try Again</button></div>}
          {!base && <p>The story isn’t here yet.</p>}
        </div>
        {!small && front}
      </header>
      {story && !small && story.chapters.length > 1 && <Years all={story.chapters} now={now} away={!!person || inset.right > 0} onGo={visit} onWide={setYears} />}
      {story?.chapters.map((c) => (
        <section key={c.id} class={`su-chapter${small ? '' : ' dw-columns'}${lit && !hasAny(c, linesOf(f, c).flat(), lit) ? ' is-faded' : ''}`} data-chapter={c.id} aria-labelledby={`summary-${c.id}`}>
          <Head c={c} />
          <div class="su-shown">
            {c.screens.map((s, i) => <One key={i} s={s} small={small} room={room} title={i ? '' : c.title}
              shot={(pic) => <Shot key={`${small}`} pic={pic} small={small} room={room} half={!!s.also} onOpen={open(pic)} />}
              words={<Words f={f} text={s.words} at={at} onPerson={openPerson} big={!s.pic} label={s.label} source={s.source} />} />)}
            <Down f={f} lines={linesOf(f, c)} screens={c.screens} tight={small || room.wide < 36 * room.rem} at={at} onPerson={openPerson} />
          </div>
        </section>
      ))}
      {story && showing && <Present f={f} story={story} steps={stepsOf(story)} at={Number(path[1]) - 1} still={still} onStep={(i) => setPath(['show', String(i + 1)], 'replace')}
        onLeave={(id) => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setPath(id ? [id] : [], 'replace'); if (id) jump(id) }} />}
    </div>
  )
}

const Head = ({ c }: { c: Chapter }) => <h2 id={`summary-${c.id}`} tabIndex={-1}><span class="su-year dw-year">{c.year}</span>{' '}<span class="su-title dw-part">{tidy(c.title)}</span></h2>

/** The title already says it when a chapter is named after the line of ink under it. */
const said = (a: string, b: string) => { const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return bare(a) === bare(b) }

function One({ s, title, small, room, shot, words }: { s: Screen; title: string; small: boolean; room: Room; shot(pic: StoryPicture): preact.ComponentChildren; words: preact.ComponentChildren }) {
  const c = s.pic && (small ? s.pic.phone : s.pic.wide), ink = s.ink?.filter((x) => !said(x, title))
  return (
    <div class={`su-screen is-${s.also ? 'couple' : c ? shapeOf(c) : 'words'}${c && !small && !s.also && isBeside(c, room) ? ' is-beside' : ''}${s.hold ? ' su-hold' : ''}`}>
      {s.pic && <div class="su-seen">{shot(s.pic)}<Note ink={ink} caption={s.caption} kind={s.pic.kind} /></div>}
      {s.also && <div class="su-seen">{shot(s.also.pic)}<Note caption={s.also.caption} kind={s.also.pic.kind} /></div>}
      <div class="su-under">
        {!s.pic && <Ink lines={ink} />}
        {words}
      </div>
    </div>
  )
}

/** The years up the right side, in one strip of glass. The pale lens sits on the one being read. */
function Years({ all, now, away, onGo, onWide }: { all: Chapter[]; now: string | null; /** somebody's page, or a search, is over that side */ away: boolean; onGo(id: string): void; /** how wide they are, so the story can make room */ onWide(px: number): void }) {
  const i = all.findIndex((c) => c.id === now), bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => { const say = () => onWide(Math.ceil(bar.current!.offsetWidth)), o = new ResizeObserver(say); say(); o.observe(bar.current!); return () => o.disconnect() }, [])
  return (
    <nav ref={bar} class={`su-years${away ? ' is-away' : ''}`} inert={away || undefined} aria-label="Chapters" style={{ '--n': all.length, '--at': Math.max(0, i) }}>
      <ol class="dw-glass" data-on={i >= 0}>{all.map((c) => (
        <li key={c.id}><a href={`#/summary/${c.id}`} aria-label={`${c.year}, ${tidy(c.title)}`} aria-current={c.id === now ? 'location' : undefined}
          onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onGo(c.id) }}>{c.year}</a></li>
      ))}</ol>
    </nav>
  )
}
