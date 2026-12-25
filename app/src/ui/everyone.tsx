import { useMemo, useRef } from 'preact/hooks'
import { type Family, lifespan } from '../data/family.ts'
import { generations } from '../data/generations.ts'
import type { Picture } from '../data/types.ts'
import { apart, kinWord, lower, nameFor } from '../data/words.ts'
import { useEnds } from '../views/ends.ts'
import { tidy, useFocusHere } from './bits.tsx'
import { Page } from './page.tsx'

/** Everybody's name on one plain page. It's only made when somebody asks for it, and it's the page for a keyboard or a screen reader. */
export function Everyone({ f, id, chapter, small, canFly, inert, onOpen, onClose, onChapter, onSee, onPicture }: { f: Family; id: string | null; chapter?: string; small: boolean; canFly: boolean; inert: boolean; onOpen(id: string): void; onClose(): void; onChapter(slug: string | null): void; onSee(id: string): void; onPicture(l: Picture[], i: number): void }) {
  const groups = useMemo(() => generations(f), [f]), p = f.get(id)
  const box = useRef<HTMLDivElement>(null), ends = useEnds(box, [f])
  const top = useFocusHere<HTMLHeadingElement>('everyone', !p)
  return (
    <main class="view every dw dw-wall" id="main" inert={inert || undefined}>
      <div class="view-in every-in" ref={box} onScroll={ends} inert={(p && small) || undefined}>
        <h1 class="dw-person" ref={top} tabIndex={-1}>Everyone</h1>
        {id && !p && <p class="dw-fact" role="alert">We can’t find that person.</p>}
        {groups.map((g) => <section key={g.say + g.people[0].id}><h2 class="dw-part">{g.say}</h2>
          <ul>{g.people.map((x) => { const when = x.born || x.died ? lifespan(x) : ''; return <li key={x.id}><button onClick={() => onOpen(x.id)} aria-current={x === p || undefined}><span class="dw-name">{tidy(nameFor(f, x))}</span> <span class="dw-small">{x.back === null ? <>{tidy(kinWord(f, x))}{when && <>, <span class="when">{lower(when)}</span></>}</> : when || tidy(apart(f, x))}</span></button></li> })}</ul>
        </section>)}
        {f.site.hosted && <p class="every-out"><a class="act dw-small" href="/sign-out"><span class="dw-link">Sign Out</span></a></p>}
      </div>
      {p && <Page f={f} p={p} chapter={chapter} small={small} closeText="Close" onClose={onClose} onChapter={onChapter} onInset={() => {}} onOpen={onOpen} onPicture={onPicture} onSee={canFly ? () => onSee(p.id) : null} />}
    </main>
  )
}
