import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Picture } from '../../data/types.ts'
import { renew, tryAgain } from '../../news.ts'
import { tidy } from '../../ui/bits.tsx'
import { Icon } from '../../ui/icons.tsx'
import type { ViewProps } from '../view.ts'
import { drift, type Drift } from './drift.ts'
import { One } from './steps.tsx'
import { endsOf, loadStory, pathOf, shapeOf, stepAt, storyHere, type Story } from './story.ts'
import './summary.css'

const FORWARD = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'], BACK = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace']

/** Where a family comes from, and how three people who had nothing to do with each other became one: a step to a screen, and their names closer on each. */
export default function Summary(props: ViewProps) {
  const { f, base, heading, path, setPath, openPerson, openPicture, small, still, lit, person, inset, start } = props
  const had = useRef(false) // the keyboard was on this page when the story came
  const [story, setStory] = useState(() => storyHere(base) as Story | null), [bad, setBad] = useState(false), [tryNo, setTry] = useState(0)
  useEffect(() => {
    if (!base || story) return
    let gone = false
    setBad(false); loadStory(base).then((s) => { if (!gone) { had.current = !!page.current?.contains(document.activeElement); setStory(s as Story) } }, async (e) => { console.warn('The story did not load:', e); if (await renew()) return; if (!gone) setBad(true) })
    return () => { gone = true }
  }, [base, tryNo])

  // The first pictures come first, and the rest right after, so none of them comes late to its own step.
  const [rest, setRest] = useState(false); useEffect(() => { if (!story) return; const t = setTimeout(() => setRest(true), 600); return () => clearTimeout(t) }, [story])
  const page = useRef<HTMLDivElement>(null), run = useRef<Drift | null>(null), steps = story?.steps ?? [], n = steps.length || 1, asked = stepAt(path, steps)
  const [at, setAt] = useState(asked), [full, setFull] = useState(false), box = () => page.current!.closest<HTMLElement>('.v-summary')!
  // The address follows the step, in place of the last one, so Back leaves the story and a copied link opens where it was copied.
  const live = useRef({ setPath, path, person, openPerson }); live.current = { setPath, path, person, openPerson }
  const own = useRef(asked), shut = useRef(-Infinity), whose = useRef(person)
  useLayoutEffect(() => { if (whose.current && !person) shut.current = performance.now(); whose.current = person }, [person])
  useLayoutEffect(() => {
    if (!story) return
    const d = drift(page.current!, box(), { still, first: own.current, shut: () => performance.now() - shut.current < 800, onStep(i) { own.current = i; setAt(i); if (stepAt(live.current.path, steps) !== i) live.current.setPath(pathOf(steps, i), 'replace') } })
    run.current = d
    return () => { d.stop(); run.current = null }
  }, [story, still, full])
  // A link to a step opens there, and the lit word goes back to the first. The frame puts a page back where it was scrolled to, and this has the last word.
  // Another address for the step it's on (its old number) counts too, since the frame has just put the page back to its top.
  const seen = useRef<{ story: unknown; start: number }>({ story: null, start }), word = path.join('/')
  useLayoutEffect(() => {
    if (!story || (asked === own.current && word === pathOf(steps, asked).join('/') && seen.current.story === story && seen.current.start === start)) return
    seen.current = { story, start }; own.current = asked; setAt(asked); queueMicrotask(() => run.current?.jump(asked))
  }, [story, asked, start, word])
  // The title a page opens on is the one of the step it opens at. The story's own replaces the one that waited for it, and takes the keyboard over from it.
  useLayoutEffect(() => {
    const to = page.current?.querySelector<HTMLHeadingElement>(story && own.current ? `[data-step="${own.current + 1}"] h2` : 'h1') ?? null
    if (heading && typeof heading === 'object') heading.current = to
    if (story && had.current) { had.current = false; to?.focus({ preventScroll: true }) }
  }, [story, at])

  // Somebody's page, or a search, takes the right side of a computer, and the step fits itself to what's left.
  useLayoutEffect(() => { const b = box(); b.style.setProperty('--su-aside', `${small ? 0 : inset.right}px`); return () => { b.style.removeProperty('--su-aside') } }, [inset.right, small])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const on = e.target as HTMLElement, d = run.current
      if (!d || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || live.current.person || on.closest?.('input, textarea, dialog, [inert]') || page.current!.closest('[inert]')) return
      if ((e.key === ' ' || e.key === 'Enter') && on.closest?.('a, button')) return
      if (e.key === 'Enter' && !full) return
      const by = FORWARD.includes(e.key) && !(e.key === ' ' && e.shiftKey) ? 1 : BACK.includes(e.key) || e.key === ' ' ? -1 : 0
      if (by && !(e.key === 'Backspace' && !full)) {
        e.preventDefault()
        // Steps taller than the screen are read down like any page, in Full Screen too. The side arrows go a step at a time, but in Full Screen nothing is passed over.
        if (page.current!.dataset.fits !== 'true' && (full || !/Left|Right/.test(e.key))) { if (e.key.startsWith('Arrow') && page.current!.dataset.moves !== 'true') box().scrollBy({ top: by * 60 }); else d.read(by) }
        else if (!e.repeat) d.by(by)
      } else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); d.go(e.key === 'Home' ? 0 : n - 1) }
      else if (e.key === 'Escape' && full) { e.preventDefault(); leave() }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [full, n])

  // The menu, Find Someone and the rest of the frame can be pressed while a step is still sliding in. That step and its address come first, so Back, the menu and Find Someone all come back to it.
  useEffect(() => {
    let again = false
    const press = (e: MouseEvent) => {
      const on = (e.target as Element).closest?.<HTMLElement>('a[href], button'), was = location.hash
      if (!on || again || page.current!.contains(on) || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      run.current?.finish()
      // What's pressed goes by the address, so it's pressed once that has been heard. Find Someone doesn't, and a phone only brings up its keyboard within the press itself.
      if (location.hash === was || on.matches('.find-open')) return
      e.preventDefault(); e.stopImmediatePropagation()
      addEventListener('hashchange', () => requestAnimationFrame(() => { again = true; on.click(); again = false }), { once: true })
    }
    const key = (e: KeyboardEvent) => { if (e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) run.current?.finish() }
    addEventListener('click', press, true); addEventListener('keydown', key, true); return () => { removeEventListener('click', press, true); removeEventListener('keydown', key, true) }
  }, [])

  // Full Screen is the same page with nothing else on it, for a TV. The browser keeps Escape for itself there, so leaving full screen leaves this too.
  const enter = () => { run.current?.finish(); const go = () => setFull(true); (document.documentElement.requestFullscreen?.() ?? Promise.resolve()).then(go, go) }
  const leave = () => { run.current?.finish(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setFull(false) }
  useEffect(() => {
    if (!full) return
    const was = !!document.fullscreenElement, out = () => { if (was && !document.fullscreenElement) { run.current?.finish(); setFull(false) } }
    let lock: { release(): Promise<void> } | null = null, gone = false
    const wake = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((l: any) => { if (gone) l.release(); else lock = l }, () => {}) } // the screen stays awake while somebody's talking
    wake(); document.addEventListener('fullscreenchange', out); document.addEventListener('visibilitychange', wake); page.current?.querySelector<HTMLElement>('.su-keys')?.focus({ preventScroll: true })
    return () => { gone = true; document.removeEventListener('fullscreenchange', out); document.removeEventListener('visibilitychange', wake); lock?.release().catch(() => {}); // Back to the button that opened it, or to the step the story has got to since.
      page.current?.querySelector<HTMLElement>(own.current ? `[data-step="${own.current + 1}"] h2` : '.su-present')?.focus({ preventScroll: true }) }
  }, [full])

  const whole = useMemo(() => { const m = new Map<string, Picture>(); for (const p of [...f.people, ...f.beside]) for (const x of p.pictures) if (!m.has(x.id)) m.set(x.id, x); return m }, [f])
  // The arrows go through the story's own pictures, in the order it's told.
  const all = useMemo(() => [...new Set((story?.steps ?? []).flatMap((s) => [...(s.lines ?? []), s.photo].flatMap((x) => (x && whole.get(x.id)) || [])))], [story, whole])
  // Something can be pressed while its step is still sliding in. The step and its address come first, or Back would go to the step before.
  const from = (i: number, open: () => void) => { const was = location.hash; run.current?.land(i); if (location.hash === was) open(); else addEventListener('hashchange', () => requestAnimationFrame(open), { once: true }) }
  const onPicture = (i: number) => (id: string) => { const x = whole.get(id); return x ? () => from(i, () => openPicture(all, all.indexOf(x))) : null }
  const towns = useMemo(() => [...new Set(steps.flatMap((s) => (shapeOf(s) ? s.big.map((b) => b.text) : [])))], [story]), ends = useMemo(() => endsOf(steps), [story])
  const title = <h1 class="su-title dw-story" tabIndex={-1}>{tidy(story?.title || f.site.title)}</h1>

  if (!story) return (
    <div class="su-page dw" ref={page} data-small={small}><section class="su-step" data-empty>{title}
      {bad && <div class="su-said" role="alert"><p class="su-small">The story didn’t load.</p><button class="su-present dw-glass dw-name" onClick={() => { page.current?.querySelector<HTMLElement>('h1')?.focus(); tryAgain(() => setTry(tryNo + 1)) }}>Try Again</button></div>}
      {!base && <p class="su-small">The story isn’t here yet.</p>}
    </section></div>
  )
  // Where the steps are taller than the screen there's more to read on the last one too.
  const tall = page.current?.dataset.fits === 'false'
  return (
    <div class="su-page dw" ref={page} data-small={small} data-cover={full || undefined} onClick={full ? (e) => { if (!(e.target as HTMLElement).closest('button, a') && !getSelection()?.toString()) run.current?.read(1) } : undefined}>
      <div class="su-air" aria-hidden="true">{story.names.map((x) => <span key={x.id} class="su-flyer">{x.name}</span>)}{towns.map((t) => <span key={t} class="su-flyer is-town" data-town={t} data-to={ends.indexOf(t) + 1 || undefined}>{tidy(t)}</span>)}</div>
      <div class="su-ways">
        {!full && <button class="su-next dw-glass" aria-label={`Next, ${at + 1} of ${n}`} hidden={at === n - 1} style={{ '--part': (at + 1) / n }} onClick={() => run.current?.by(1)}><svg class="su-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22.4" /><circle cx="24" cy="24" r="22.4" pathLength="1" /></svg><Icon name="down" /></button>}
        {!full && !small && <button class="su-present is-top dw-glass" hidden={inset.right > 0} aria-label="Full Screen" onClick={enter}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></svg><span>Full Screen</span></button>}
        {full && <div class="su-keys dw-glass" role="group" aria-label={tidy(story.title)} tabIndex={-1}>
          <button class="dw-tap" onClick={() => run.current?.read(-1)} aria-disabled={at === 0 && !tall} aria-label="Back"><Icon name="back" /></button>
          <span class="su-count" role="status">{`${at + 1} of ${n}`}</span>
          <button class="dw-tap" onClick={() => run.current?.read(1)} aria-disabled={at === n - 1 && !tall} aria-label="Next"><Icon name="next" /></button>
          <button class="dw-tap" onClick={leave} aria-label="Leave Full Screen"><Icon name="close" /></button>
        </div>}
      </div>
      <div class="su-steps">{story.steps.map((s, i) => (
        <div key={i} class={`su-room${lit && !s.people.some((id) => lit.has(id)) ? ' is-faded' : ''}`}>
          <div class="su-hold"><div class="su-pin"><One f={f} story={story} i={i} at={['#/summary', ...pathOf(steps, i)].join('/')} near={rest || Math.abs(i - at) < 2} now={i === at} onPerson={full ? null : (id) => from(i, () => live.current.openPerson(id))} onPicture={full ? null : onPicture(i)}
            head={i ? undefined : title} /></div></div>
        </div>
      ))}</div>
    </div>
  )
}
