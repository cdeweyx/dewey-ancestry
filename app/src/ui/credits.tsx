import { useRef } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { useEnds } from '../views/ends.ts'
import { tidy, useFocusHere } from './bits.tsx'

/** Who made what the site uses, for the licenses that ask. It's one press from the foot of Everyone, and nothing else on the site says any of it. */
export function Credits({ f, inert }: { f: Family; inert: boolean }) {
  const box = useRef<HTMLDivElement>(null), ends = useEnds(box, [f]), top = useFocusHere<HTMLHeadingElement>('credits')
  return (
    <main class="view every dw dw-wall" id="main" inert={inert || undefined}>
      <div class="view-in every-in" ref={box} onScroll={ends}>
        <h1 class="dw-person" ref={top} tabIndex={-1}>Credits</h1>
        <dl class="credits">
          {(f.site.credits ?? []).map((c) => <div key={c.what}><dt class="dw-caption">{tidy(c.what)}</dt><dd class="dw-small">{c.says.map((x, i) => (typeof x === 'string' ? tidy(x) : <a key={i} class="dw-link" href={x.url} target="_blank" rel="noreferrer">{tidy(x.name)}</a>))}</dd></div>)}
          <div>
            <dt class="dw-caption">Licenses</dt>
            <dd class="dw-small">
              <a class="dw-link" href="./notices.txt" target="_blank" rel="noreferrer">Software</a>
              {' and '}
              <a class="dw-link" href="./fonts/OFL.txt" target="_blank" rel="noreferrer">fonts</a>
            </dd>
          </div>
        </dl>
      </div>
    </main>
  )
}
