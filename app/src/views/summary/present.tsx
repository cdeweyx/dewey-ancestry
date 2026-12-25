import { useEffect, useLayoutEffect, useRef } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import { tidy } from '../../ui/bits.tsx'
import { Icon } from '../../ui/icons.tsx'
import { biggest, Ink, Meet, Note, srcset, Words } from './parts.tsx'
import { onTop, useRoom, type Room } from './room.ts'
import { least, linesOf, meetOf, surenessOf, type Step, type Story, type StoryPicture } from './story.ts'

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
  useEffect(() => { const n = steps.slice(at + 1).find((x) => x.is === 'screen' && x.pic && !(s.is === 'screen' && x.pic === s.pic)); if (n?.is === 'screen' && n.pic) { const i = new Image(); i.sizes = '75vw'; i.srcset = srcset(n.pic.wide) } }, [at])

  const room = useRoom(), count = `${at + 1} of ${steps.length}`, meets = s.is === 'screen' && !!s.also && s.chapter.screens.at(-1) === s.screen && meetOf(linesOf(f, s.chapter))
  // Under a tall picture there's no height to spare, so the label follows the last word there.
  const over = s.is === 'screen' && !s.also && !!s.pic && onTop(s.pic.wide, room)
  return (
    <dialog class="su-present-on dw dw-wall" data-cover tabIndex={-1} ref={box} aria-label={tidy(story.title)} onCancel={(e) => { e.preventDefault(); leave() }}>
      {s.is === 'screen' && <p class="su-when"><span>{s.chapter.year}</span> <span class="su-of">{tidy(s.chapter.title)}</span></p>}
      <div class="su-stage" aria-live="polite"><div class={`su-now${s.is === 'cover' ? put(story.cover, room) : s.is === 'screen' ? s.also ? ' is-couple' : put(s.pic, room) : ''}`} key={s.is === 'screen' && s.screen.hold ? `held-${at}` : at} data-still={still || (s.is === 'screen' && !!s.screen.hold)} style={sizeOf(s.is === 'cover' ? story.cover : s.is === 'screen' ? s.pic : null)}>
        {s.is === 'cover' && <>{story.cover && <Big pic={story.cover} caption={story.cover.caption} />}<div class="su-said"><p class="dw-person">{tidy(story.title)}</p><p class="su-opening dw-story">{tidy(story.opening)}</p></div></>}
        {s.is === 'year' && <div class="su-said su-alone"><p class="su-year dw-year">{s.chapter.year}</p><p class="su-title dw-person">{tidy(s.chapter.title)}</p></div>}
        {s.is === 'screen' && <>
          {s.pic && (s.also ? <div class="su-both"><Big pic={s.pic} caption={s.caption} /><Big pic={s.also.pic} caption={s.also.caption} /></div> : <Big pic={s.pic} ink={s.ink} caption={s.caption} />)}
          <div class={s.pic ? 'su-said' : 'su-said su-alone'}>{!s.pic && <Ink lines={s.ink} />}<Words f={f} text={s.screen.words} at="" onPerson={null} big={!s.pic} label={over ? s.screen.label : undefined} />{s.screen.label && !over && <p class="su-least dw-small">{tidy(s.screen.label)}</p>}
            {meets && <Meet f={f} at="" onPerson={null} {...meets} sure={least(linesOf(f, s.chapter).map((l) => surenessOf(l, s.chapter.screens)))} />}</div></>}
      </div></div>
      <div class="su-keys dw-glass">
        <button onClick={() => move(-1)} aria-disabled={at === 0} aria-label="Back"><Icon name="back" /></button>
        <span class="su-count dw-small">{count}</span>
        <button onClick={() => move(1)} aria-disabled={at === steps.length - 1} aria-label="Next"><Icon name="next" /></button>
        <button onClick={leave} aria-label="Leave Full Screen"><Icon name="close" /></button>
      </div>
    </dialog>
  )
}

const put = (pic: StoryPicture | null, room: Room) => (pic ? onTop(pic.wide, room) ? ' is-top' : ' is-side' : '')
/** The widest the picture may be and its shape. The styles make its column from them, so the words under it are as wide as it is. */
const sizeOf = (pic: StoryPicture | null) => (pic ? { '--most': `${pic.wide.max}px`, '--ratio': pic.wide.w / pic.wide.h } : undefined)
/** A print on the wall, with what it is right under it. The marks are drawn at the picture's own size, so they stay on their lines however it's fitted. `src` comes last, or Safari fetches the biggest file as well. */
const Big = ({ pic, ink, caption }: { pic: StoryPicture; ink?: string[]; caption?: string }) => {
  const { wide: c } = pic
  return <div class="su-big">
    <div class="su-big-shot dw-print"><span class="su-place" style={{ '--ratio': c.w / c.h, '--own': pic.own.join(' ') }}><img alt={tidy(pic.alt)} sizes="75vw" srcset={srcset(c)} src={biggest(c)} width={c.w} height={c.h} draggable={false} />
      {c.marks?.map((m) => <i key={m[1]} class="dw-mark" aria-hidden="true" style={{ left: `${m[0] * 100}%`, top: `${m[1] * 100}%`, width: `${m[2] * 100}%`, height: `${m[3] * 100}%` }} />)}</span></div>
    <Note ink={ink} caption={caption} kind={pic.kind} />
  </div>
}
