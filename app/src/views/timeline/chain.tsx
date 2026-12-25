import type { Family } from '../../data/family.ts'
import { nameFor } from '../../data/words.ts'
import { picName, tidy } from '../../ui/bits.tsx'
import type { ViewProps } from '../view.ts'
import { spanOf, type Lived } from './moments.ts'

/** Lives that reach back, one overlapping the next, on one scale of years with the oldest on top. The band between two lines is the time both were alive.
 *  It stands where a moment's picture would be. How sure it is gets said once, with the moment's words. */
export function Chain({ f, lives, openPerson }: { f: Family; lives: Lived[]; openPerson(id: string): void }) {
  const { first, last } = spanOf(lives), x = (y: number) => ((y - first) / (last - first)) * 100
  const rows = lives.map((l, i) => ({ l, younger: lives[i - 1], older: lives[i + 1] })).reverse()
  return (
    <ol class="tl-chain">
      {rows.map(({ l, younger, older }) => (
        <li key={l.p.id} style={{ '--clear': `${x(older ? Math.min(l.to, older.to) : l.from).toFixed(2)}%`, '--start': `${x(l.from).toFixed(2)}%`, '--stop': `${x(l.to).toFixed(2)}%` }} class={l.from + l.to > first + last ? 'tl-late' : ''}>
          {older && <i class="tl-both" aria-hidden="true" style={{ left: `${x(Math.max(l.from, older.from))}%`, right: `${100 - x(Math.min(l.to, older.to))}%` }} />}
          <i class={`tl-life${l.open[0] ? ' tl-early' : ''}${l.open[1] ? ' tl-after' : ''}`} aria-hidden="true" />
          <button onClick={() => openPerson(l.p.id)}>
            <b class="dw-name">{nameFor(f, l.p)}</b> <small>{l.years}</small>
            {younger && <span class="sr">. Alive at the same time as {nameFor(f, younger.p)} for {l.shared} {l.shared === 1 ? 'year' : 'years'}</span>}
          </button>
        </li>
      ))}
    </ol>
  )
}

/** How we know each life overlapped the one before, with the records that say so. A record opens where every other picture does. */
export function HowWeKnow({ lives, openPicture }: { lives: Lived[]; openPicture: ViewProps['openPicture'] }) {
  const all = [...new Set(lives.flatMap((l) => l.records))]
  return (
    <ul class="tl-how">
      {lives.filter((l) => l.why).map((l) => <li key={l.p.id}>{tidy(l.why)}{l.records.map((x) => <span key={x.id}> <button data-pic={x.id} onClick={() => openPicture(all, all.indexOf(x))}>{picName(x)}</button></span>)}</li>)}
    </ul>
  )
}
