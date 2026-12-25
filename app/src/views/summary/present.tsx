import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { tidy } from '../../ui/bits.tsx'
import { Icon } from '../../ui/icons.tsx'
import { biggest, Ink, Note, srcset, Words } from './parts.tsx'
import type { Step, Story, StoryPicture } from './story.ts'

/** The same story on a TV, one screen at a time. A clicker, the arrow keys, Space or the buttons move it. Nothing moves by itself. */
export function Present({ f, story, steps, at: asked, still, onStep, onLeave }: { f: Family; story: Story; steps: Step[]; at: number; still: boolean; onStep(i: number): void; onLeave(chapter: string | null): void }) {
  const at = Number.isInteger(asked) ? Math.min(steps.length - 1, Math.max(0, asked)) : 0, s = steps[at], box = useRef<HTMLDialogElement>(null)
  const leave = () => onLeave(s.is === 'cover' ? null : s.chapter.id), live = useRef(leave); live.current = leave
  // Presses can come faster than the page changes, so the next one counts from where the last one was going.
  const going = useRef(at); useLayoutEffect(() => { going.current = at }, [at])
  const move = (n: number) => { const to = going.current + n; if (to >= 0 && to < steps.length) { going.current = to; onStep(to) } }

  useEffect(() => {
    const d = box.current!
    if (!d.open) d.showModal()
    d.focus() // not a button: nothing's been picked yet
    const k = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest?.('button')) return
      const on = ['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key), off = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)
      if (on || off) { e.preventDefault(); e.stopPropagation(); move(on ? 1 : -1) }
    }
    // In full screen the browser keeps Escape for itself, so leaving full screen leaves this too.
    const full = !!document.fullscreenElement, out = () => { if (full && !document.fullscreenElement) live.current() }
    // On the page itself, since a press on the picture takes the focus off every button.
    document.addEventListener('keydown', k, true); document.addEventListener('fullscreenchange', out)
    return () => { document.removeEventListener('keydown', k, true); document.removeEventListener('fullscreenchange', out) }
  }, [])
  // The screen stays awake while somebody's talking.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null, gone = false
    const get = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((l: any) => { if (gone) l.release(); else lock = l }, () => {}) }
    get(); document.addEventListener('visibilitychange', get)
    return () => { gone = true; document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}) }
  }, [])
  // The next picture is fetched while this one is up.
  useEffect(() => { const n = steps.slice(at + 1).find((x) => x.is === 'screen' && x.pic && !(s.is === 'screen' && x.pic === s.pic)); if (n?.is === 'screen' && n.pic) { const i = new Image(); i.sizes = '90vw'; i.srcset = srcset(n.pic.wide) } }, [at])

  return (
    <dialog class="su-present-on dw dw-wall" data-cover tabIndex={-1} ref={box} aria-label={tidy(story.title)} onCancel={(e) => { e.preventDefault(); leave() }}>
      {s.is !== 'cover' && s.is !== 'year' && <p class="su-when">{s.chapter.year}</p>}
      <div class="su-stage" aria-live="polite"><div class="su-now" key={s.is === 'screen' && s.screen.hold ? `held-${at}` : at} data-still={still || (s.is === 'screen' && !!s.screen.hold)}>
        {s.is === 'cover' && <>{story.cover && <Big pic={story.cover} />}<div class="su-said"><p class="dw-person">{tidy(story.title)}</p><p class="su-opening dw-story">{tidy(story.opening)}</p>{story.cover?.caption && <p class="su-note dw-small">{tidy(story.cover.caption)}</p>}</div></>}
        {s.is === 'year' && <div class="su-said su-alone"><p class="su-year dw-year">{s.chapter.year}</p><p class="su-title dw-person">{tidy(s.chapter.title)}</p></div>}
        {s.is === 'screen' && <>{s.pic && <Big pic={s.pic} />}<div class={s.pic ? 'su-said' : 'su-said su-alone'}><Ink lines={s.ink} /><Words f={f} text={s.screen.words} at="" onPerson={null} big={!s.pic} label={s.screen.label} /><Note caption={s.caption} kind={s.pic?.kind} /></div></>}
      </div></div>
      <div class="su-keys dw-glass">
        <button onClick={() => move(-1)} aria-disabled={at === 0} aria-label="Back"><Icon name="back" /></button>
        <button onClick={() => move(1)} aria-disabled={at === steps.length - 1} aria-label="Next"><Icon name="next" /></button>
        <button onClick={leave} aria-label="Leave"><Icon name="close" /></button>
      </div>
    </dialog>
  )
}

/** The mark is drawn at the picture's own size, so it stays on its line however the picture is fitted. */
const Big = ({ pic }: { pic: StoryPicture }) => <div class="su-big-shot" style={{ '--most': `${pic.wide.max}px`, '--ratio': pic.wide.w / pic.wide.h }}><img alt={tidy(pic.alt)} src={biggest(pic.wide)} srcset={srcset(pic.wide)} sizes="90vw" width={pic.wide.w} height={pic.wide.h} draggable={false} />{pic.wide.mark && <svg class="su-big-mark" aria-hidden="true" viewBox={`0 0 ${pic.wide.w} ${pic.wide.h}`}><rect x={pic.wide.mark[0] * pic.wide.w} y={pic.wide.mark[1] * pic.wide.h} width={pic.wide.mark[2] * pic.wide.w} height={pic.wide.mark[3] * pic.wide.h} /></svg>}</div>
