import type { Person } from '../data/types.ts'

/** Splits "about 1851" so the word sits back and the year stays in line with the ones above it. */
const parts = (t: string) => { const m = /^(\D+)\s(\d.*)$/.exec(t); return m ? { word: m[1].toLowerCase(), year: m[2] } : { word: '', year: t } }

/** Born and died, each in its own column. A year with no other beside it says which one it is. Somebody with neither gets nothing. */
export function Years({ p }: { p: Person }) {
  const b = p.born?.text, d = p.living ? undefined : p.died?.text
  const cell = (t: string | undefined, alone: string) => {
    if (!t) return <span class="d-year" />
    const { word, year } = parts(t), say = [alone, word].filter(Boolean).join(' ')
    return <span class="d-year">{say && <span class="d-quiet">{say} </span>}{year}</span>
  }
  return <span class="years">{cell(b, d ? '' : 'born')}{cell(d, b ? '' : 'died')}</span>
}
