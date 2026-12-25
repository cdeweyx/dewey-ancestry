import type { Person } from '../data/types.ts'

/** Splits "about 1851" so the word sits back and the year stays in line with the ones above it. */
const parts = (t: string) => { const m = /^(\D+)\s(\d.*)$/.exec(t); return m ? { word: m[1].toLowerCase(), year: m[2] } : { word: '', year: t } }

/** "1938 to 2018", with every born year under the last one and every died year too. One year on its own says which it is and stays
 *  in its own column. Somebody with neither gets nothing. */
export function Years({ p }: { p: Person }) {
  const b = p.born?.text, d = p.living ? undefined : p.died?.text
  const cell = (t: string, at: 'born' | 'died', alone: boolean) => {
    const { word, year } = parts(t), say = [alone ? at : '', word].filter(Boolean).join(' ')
    return <span class={`d-year ${at}`}>{say && <span class="d-quiet">{say} </span>}{year}</span>
  }
  return <span class="d-years">{b && cell(b, 'born', !d)}{b && d && <span class="d-year d-quiet to">to</span>}{d && cell(d, 'died', !b)}</span>
}
