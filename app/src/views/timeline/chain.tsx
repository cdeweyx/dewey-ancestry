import type { Family } from '../../data/family.ts'
import { lifespan, nameFor } from '../../data/family.ts'
import { Truth } from '../../ui/bits.tsx'
import { scaleFor, type Link } from './lives.ts'

/** Lives that reach back, one overlapping the next, on one scale of years. The band between two lines is the time both were alive. It stands where a moment's picture would be. */
export function Chain({ f, links, openPerson }: { f: Family; links: Link[]; openPerson(id: string): void }) {
  const s = scaleFor(links.map((l) => l.life), 100)
  const at = (l: Link) => ({ '--start': `${s.x(l.life.from).toFixed(2)}%`, '--stop': `${s.x(l.life.to).toFixed(2)}%` })
  return (
    <ol class="tl-chain">
      {links.map((l, i) => {
        const p = l.life.p, before = links[i - 1]
        return (
          <li key={p.id} style={at(l)} class={l.life.from > (s.first + s.last) / 2 ? 'tl-late' : ''}>
            {before && <i class="tl-both" aria-hidden="true" style={{ left: `${s.x(Math.max(l.life.from, before.life.from))}%`, right: `${100 - s.x(Math.min(l.life.to, before.life.to))}%` }} />}
            <button onClick={() => openPerson(p.id)}>
              <span><b class="dw-name">{nameFor(f, p)}</b> <small>{p.living ? `born ${p.born!.text}` : lifespan(p)}</small>{l.label !== 'On record' && links[i - 1]?.label !== l.label && <Truth label={l.label} />}</span>
              {before && <span class="sr">Alive at the same time as {nameFor(f, before.life.p)} for {l.shared} years</span>}
            </button>
            <i class="tl-life" aria-hidden="true" />
          </li>
        )
      })}
    </ol>
  )
}
