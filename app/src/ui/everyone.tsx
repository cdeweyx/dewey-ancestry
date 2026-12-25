import type { RefObject } from 'preact'
import { useLayoutEffect, useMemo, useRef } from 'preact/hooks'
import { type Family, lifespan } from '../data/family.ts'
import { generations } from '../data/generations.ts'
import type { Picture } from '../data/types.ts'
import { apart, nameFor } from '../data/words.ts'
import { isStill } from '../motion.ts'
import { useEnds } from '../views/ends.ts'
import { Round, tidy, Under, useFocusHere } from './bits.tsx'
import { Page } from './page.tsx'
import { LOW } from './sheet.tsx'

/**
 * The list makes room for a page, or for search, at the right of it: it goes to as many columns as fit, so no name is ever cut. Whoever
 * was pressed stays at the same height, and closing puts the list back where it was. It's away for a moment while it changes. An upright
 * phone's page comes up over the list, so there nothing moves.
 */
function useRoom(box: RefObject<HTMLElement | null>, wanted: boolean) {
  const has = useRef<boolean | null>(null), was = useRef<{ from: number; to: number } | null>(null)
  useLayoutEffect(() => {
    const b = box.current!; if (has.current === wanted) return
    const change = () => {
      const top = (e: Element) => e.getBoundingClientRect().top, rows = [...b.querySelectorAll('li')], sees = (e?: Element | null) => !!e && top(e) > 60 && top(e) < innerHeight - 90
      const now = b.querySelector('[aria-current]'), hold = sees(now) ? now! : rows.find(sees), y = hold && top(hold), from = b.scrollTop
      b.toggleAttribute('data-beside', wanted)
      if (!wanted && was.current && Math.abs(was.current.to - from) < 2) b.scrollTop = was.current.from
      else if (hold) b.scrollTop += top(hold) - y!
      was.current = wanted ? { from, to: b.scrollTop } : null; has.current = wanted
    }
    if (has.current === null || isStill() || matchMedia(LOW).matches) return change()
    // From search to somebody's page there's a moment with neither, and the list stays as it is.
    let fade: Animation | undefined
    const t = setTimeout(() => { fade = b.animate({ opacity: [1, 0] }, { duration: 80, fill: 'forwards' }); fade.onfinish = () => { change(); fade!.cancel(); b.animate({ opacity: [0, 1] }, 160) } }, wanted ? 0 : 60)
    return () => { clearTimeout(t); if (fade) { fade.onfinish = null; fade.cancel() } }
  }, [wanted])
}

/** By keyboard, whoever has the focus is in sight, clear of the bar and the names at the top. Safari goes by where a name would be in one long column, and there are up to three. */
const inSight = (e: FocusEvent & { currentTarget: HTMLElement }) => {
  const box = e.currentTarget, on = e.target as HTMLElement
  requestAnimationFrame(() => {
    if (document.activeElement !== on || !on.matches('li button:focus-visible, a:focus-visible')) return // the title gets it when a page closes, and that leaves the list where it was
    const r = on.getBoundingClientRect(), s = getComputedStyle(box), high = r.top - parseFloat(s.scrollPaddingTop), low = r.bottom - (innerHeight - parseFloat(s.scrollPaddingBottom))
    if (high < 0) box.scrollTop += high; else if (low > 0) box.scrollTop += Math.min(low, high)
  })
}

/** Everybody's name on one plain page. It's only made when somebody asks for it, and it's the page for a keyboard or a screen reader. */
export function Everyone({ f, id, chapter, small, canFly, inert, searching, onOpen, onClose, onChapter, onSee, onPicture }: { f: Family; id: string | null; chapter?: string; small: boolean; canFly: boolean; inert: boolean; /** Search is open at the right of it */ searching: boolean; onOpen(id: string): void; onClose(): void; onChapter(slug: string | null): void; onSee(id: string): void; onPicture(l: Picture[], i: number): void }) {
  const groups = useMemo(() => generations(f), [f]), p = f.get(id)
  const box = useRef<HTMLDivElement>(null), ends = useEnds(box, [f])
  useRoom(box, !!p || (searching && !small))
  const top = useFocusHere<HTMLHeadingElement>('everyone', !p)
  return (
    <main class="view every dw dw-wall" id="main" inert={inert || undefined}>
      <div class="view-in every-in" ref={box} onScroll={ends} onFocusIn={inSight} inert={(p && small) || undefined}>
        <h1 class="dw-person" ref={top} tabIndex={-1}>Everyone</h1>
        {id && !p && <p class="dw-fact" role="alert">We can’t find that person.</p>}
        {groups.map((g) => <section key={g.say + g.people[0].id}><h2 class="dw-part">{g.say}</h2>
          <ul>{g.people.map((x) => <li key={x.id}><button onClick={() => onOpen(x.id)} aria-current={x === p || undefined}><span class="dw-name">{tidy(nameFor(f, x))}</span> <span class="dw-small">{x.back === null || x.back === 1 ? <Under f={f} p={x} /> : x.born || x.died ? lifespan(x) : tidy(apart(f, x))}</span><Round p={x} at="list" /></button></li>)}</ul>
        </section>)}
        {f.site.hosted && <p class="every-out"><a class="act dw-small" href="/sign-out"><span class="dw-link">Sign Out</span></a></p>}
      </div>
      {p && <Page f={f} p={p} chapter={chapter} small={small} closeText="Close" onClose={onClose} onChapter={onChapter} onInset={() => {}} onOpen={onOpen} onPicture={onPicture} onSee={canFly ? () => onSee(p.id) : null} />}
    </main>
  )
}
