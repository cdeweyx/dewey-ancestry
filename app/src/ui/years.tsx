import type { Person } from '../data/types.ts'

/** Splits "about 1851" so the word sits back and the year stays in line with the ones above it. */
const parts = (t: string) => { const m = /^(\D+)\s(\d.*)$/.exec(t); return m ? { word: m[1].toLowerCase(), year: m[2] } : { word: '', year: t } }

/** Born and died, side by side, so the years line up from row to row. One year on its own says which it is and takes the right edge.
 *  Somebody with neither gets nothing. */
export function Years({ p }: { p: Person }) {
  const b = p.born?.text, d = p.living ? undefined : p.died?.text
  const cell = (t: string, alone: string) => {
    const { word, year } = parts(t), say = [alone, word].filter(Boolean).join(' ')
    return <span class={`d-year${alone ? ' alone' : ''}`}>{say && <span class="d-quiet">{say} </span>}{year}</span>
  }
  return <span class="years">{b && cell(b, d ? '' : 'born')}{d && cell(d, b ? '' : 'died')}</span>
}
