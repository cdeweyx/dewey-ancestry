import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { tidy } from '../../ui/bits.tsx'
import type { ViewProps } from '../view.ts'
import { Down, Ink, Note, shapeOf, Shot, Words } from './parts.tsx'
import { Present } from './present.tsx'
import { lineOf, loadStory, stepsOf, storyHere, type Chapter, type Screen, type StoryPicture } from './story.ts'
import './summary.css'

/** The family's story, top to bottom: a cover, then a few years, each with two or three pictures and a few words. */
export default function Summary(props: ViewProps) {
  const { f, base, heading, path, setPath, openPerson, openPicture, small, still } = props
  const [story, setStory] = useState(() => storyHere(base)), [bad, setBad] = useState(false), [tryNo, setTry] = useState(0)
  const page = useRef<HTMLDivElement>(null), [now, setNow] = useState<string | null>(null)
  useEffect(() => {
    if (!base || story) return
    let gone = false
    setBad(false); loadStory(base).then((s) => { if (!gone) setStory(s) }, (e) => { console.warn('The story did not load:', e); if (!gone) setBad(true) })
    return () => { gone = true }
  }, [base, tryNo])

  const whole = useMemo(() => { const m = new Map<string, Picture>(); for (const p of [...f.people, ...f.beside]) for (const x of [...p.pictures, ...(p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])]) if (!m.has(x.id)) m.set(x.id, x); return m }, [f])
  const open = (p: StoryPicture) => { const x = whole.get(p.id); return x ? () => openPicture([x], 0) : null }
  const showing = path[0] === 'show', chapter = story?.chapters.find((c) => c.id === path[0]) ?? null
  const at = `#/summary${chapter ? `/${chapter.id}` : ''}`

  const box = () => page.current!.closest('.v-summary')!
  const jump = (id: string, focus = false) => {
    const el = page.current?.querySelector<HTMLElement>(`[data-chapter="${id}"]`)
    if (!el) return
    box().scrollTop += el.getBoundingClientRect().top - box().getBoundingClientRect().top - (small ? 0 : parseFloat(getComputedStyle(el).scrollMarginTop) || 0)
    if (focus) el.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
  }
  // A link to a year starts there. Coming back finds the page where it was left, which the frame has already done by now.
  useEffect(() => { if (chapter && box().scrollTop < 2) jump(chapter.id) }, [story, chapter?.id])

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

  const present = () => { const go = () => setPath(['show', '1']); (document.documentElement.requestFullscreen?.() ?? Promise.resolve()).then(go, go) }
  const title = story?.title || f.site.title
  return (
    <div class="page dw" ref={page} data-small={small}>
      {story && !small && story.chapters.length > 1 && <Years all={story.chapters} now={now} onGo={(id) => { setPath([id]); jump(id, true) }} />}
      <header data-faces={!!story?.cover?.faces} class={`cover${story?.cover ? ` is-${shapeOf(small ? story.cover.phone : story.cover.wide)}` : ''}`}>
        {story?.cover && <Shot key={`${small}`} pic={story.cover} small={small} first bare={small} onOpen={open(story.cover)} />}
        {story?.cover?.caption && <p class="note of-cover dw-small">{tidy(story.cover.caption)}</p>}
        <div class="cover-words">
          <h1 class="dw-person" ref={heading} tabIndex={-1}>{tidy(title)}</h1>
          {story?.opening && <p class="opening dw-story">{tidy(story.opening)}</p>}
          {story && !small && <button class="present dw-glass dw-name" onClick={present}>Present</button>}
          {bad && <div role="alert"><p>The story didn’t load.</p><button class="present dw-glass dw-name" onClick={() => setTry(tryNo + 1)}>Try again</button></div>}
          {!base && <p>The story isn’t here yet.</p>}
        </div>
      </header>
      {story?.chapters.map((c) => (
        <section key={c.id} class="chapter" data-chapter={c.id} aria-labelledby={`summary-${c.id}`}>
          <Head c={c} small={small} />
          {c.screens.map((s, i) => <One key={i} s={s} small={small} flip={!small && turns(c, i)} title={i ? '' : c.title}
            shot={s.pic && <Shot key={`${small}`} pic={s.pic} small={small} onOpen={open(s.pic)} />}
            words={<Words f={f} text={s.words} at={at} onPerson={openPerson} big={!s.pic} label={s.label} source={s.source} />} />)}
          <Down f={f} line={lineOf(f, c)} at={at} onPerson={openPerson} />
        </section>
      ))}
      {story && showing && <Present f={f} story={story} steps={stepsOf(story)} at={Number(path[1]) - 1} still={still} onStep={(i) => setPath(['show', String(i + 1)], 'replace')}
        onLeave={(id) => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setPath(id ? [id] : [], 'replace'); if (id) jump(id) }} />}
    </div>
  )
}

const Head = ({ c, small }: { c: Chapter; small: boolean }) => <h2 id={`summary-${c.id}`} tabIndex={-1}><span class="year dw-year">{c.year}</span>{' '}<span class={small ? 'title dw-part' : 'title dw-person'}>{tidy(c.title)}</span></h2>

/** Every second picture beside its words takes the other side. A narrow portrait stays left, so its words never end up across the page from it. */
const turns = (c: Chapter, i: number) => { const side = (s: Screen) => !!s.pic && shapeOf(s.pic.wide) === 'side' && s.pic.wide.w >= s.pic.wide.h; return side(c.screens[i]) && c.screens.slice(0, i).filter(side).length % 2 === 1 }

/** The title already says it when a chapter is named after the line of ink under it. */
const said = (a: string, b: string) => { const bare = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); return bare(a) === bare(b) }

function One({ s, title, small, flip, shot, words }: { s: Screen; title: string; small: boolean; flip: boolean; shot: preact.ComponentChildren; words: preact.ComponentChildren }) {
  const c = s.pic && (small ? s.pic.phone : s.pic.wide)
  return (
    <div class={`screen is-${c ? shapeOf(c) : 'words'}${s.hold ? ' hold' : ''}${flip ? ' flip' : ''}`}>
      {s.pic && <div class="seen">{shot}<Note caption={s.caption} kind={s.pic.kind} /></div>}
      <div class="under">
        <Ink lines={s.ink?.filter((x) => !said(x, title))} />
        {words}
      </div>
    </div>
  )
}

/** The years down the side, in one strip of glass. The pale lens sits on the one being read. */
function Years({ all, now, onGo }: { all: Chapter[]; now: string | null; onGo(id: string): void }) {
  const i = all.findIndex((c) => c.id === now)
  return (
    <nav class="years" aria-label="Chapters" style={{ '--n': all.length, '--at': Math.max(0, i) }}>
      <ol class="dw-glass" data-on={i >= 0}>{all.map((c) => (
        <li key={c.id}><a href={`#/summary/${c.id}`} aria-label={`${c.year}, ${tidy(c.title)}`} aria-current={c.id === now ? 'location' : undefined}
          onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); onGo(c.id) }}>{c.year}</a></li>
      ))}</ol>
    </nav>
  )
}
