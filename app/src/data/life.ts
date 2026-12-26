import type { Line, Person, Spot, When } from './types.ts'
import { dayOf, nowhereFor, saysNothing, yearOf } from './words.ts'

export interface Moment { year: number | null; when: string; text: string; source: string; unsure?: string }

const VERB: Record<Spot['kind'], string> = { born: 'Born in', baptized: 'Baptized in', home: 'Lived in', journey: 'Traveled:', died: 'Died in', buried: 'Buried in' }
const RANK: Record<string, number> = { born: 0, baptized: 1, home: 2, journey: 2, line: 2, died: 4, buried: 5 }

/** "Born May 4 in Merrow Harbor, Maine." The year stands in its own column. A day in a church book is the baptism's. */
const onDay = (verb: string, w: When | null, place = '') => { const day = w && dayOf(w), church = !!day && /^baptized/i.test(w!.text); return `${verb}${day && !church ? ` ${day}` : ''}${place && ` in ${place}`}${church ? `, baptized ${day}` : ''}.` }

/** One life in order: the checked lines and what the tree says, oldest first. Nothing without a year is given one. A birth or a death with only a year
 *  isn't a row: the year is beside the name. A line that only repeats the year isn't a row either. They're in `quiet` when they have a source, so How We Know can still say where that year comes from. */
export function lifeInOrder(p: Person): { dated: Moment[]; undated: Moment[]; quiet: Moment[] } {
  const rows: (Moment & { rank: number })[] = []
  const lines = p.lines.filter((l) => !saysNothing(p, l))
  const said = (kind: string, year: number | null, place: string) => lines.find((l) =>
    (kind === 'born' && /^Born\b/.test(l.text)) || (kind === 'died' && /^Died\b/.test(l.text)) || (kind === 'buried' && /^Buried\b/.test(l.text)) ||
    (kind === 'home' && year !== null && l.year === year) || (l.year === year && l.text.includes(place.split(',')[0])))
  const doubts = new Map<Line, string>() // a line that says what a place does takes on why we aren't sure of it
  let last: Spot | null = null
  let row: (typeof rows)[number] | null = null
  for (const s of p.places) {
    const line = said(s.kind, s.year, s.name)
    if (line) { if (s.unsure && !line.unsure) doubts.set(line, s.unsure); continue }
    const own = s.kind === 'born' ? p.born : s.kind === 'died' ? p.died : null
    const about = s.about ? 'about ' : ''
    // The same home in two records in a row is one stay, not two moments.
    if (row && last && s.kind === 'home' && last.kind === 'home' && last.name === s.name && last.year && s.year && last.unsure === s.unsure) { row.when = `${/^(about )?\d+/.exec(row.when)![0]} to ${s.until ?? s.year}`; last = s; continue }
    const when = own ? yearOf(own) : s.year ? `${about}${s.year}${s.until && s.until !== s.year ? ` to ${s.until}` : ''}` : ''
    row = { year: own?.year ?? s.year, when, text: own ? onDay(s.kind === 'born' ? 'Born' : 'Died', own, s.name) : `${VERB[s.kind]} ${s.name}.`, source: own?.source ?? '', unsure: s.unsure, rank: RANK[s.kind] }
    last = s
    rows.push(row)
  }
  for (const k of (['born', 'died'] as const).filter((k) => nowhereFor(p, k))) {
    const w = p[k]!, verb = k === 'born' ? 'Born' : 'Died', text = onDay(verb, w)
    if (text !== `${verb}.`) rows.push({ year: w.year, when: yearOf(w), text, source: w.source ?? '', rank: RANK[k] })
  }
  for (const l of lines) rows.push({ year: l.year ?? null, when: l.year ? ((w) => (w?.year === l.year ? yearOf(w!) : String(l.year)))(/^Born\b/.test(l.text) ? p.born : /^Died\b/.test(l.text) ? p.died : null) : '', text: l.text, source: l.source ?? '', unsure: l.unsure ?? doubts.get(l), rank: /^Born\b/.test(l.text) ? 0 : /^Died\b/.test(l.text) ? 4 : RANK.line })

  // What How We Know says about a birth or a death that's only a year at the top: a line that repeats it, or what the family file has for the year itself.
  const quiet = (['born', 'died'] as const).flatMap((k): Moment[] => {
    const w = p[k], again = p.lines.filter((l) => !lines.includes(l) && (k === 'born') === /^Born/.test(l.text)); if (!w || rows.some((r) => (k === 'born' ? /^(Born|Baptized)\b/ : /^(Died|Buried)\b/).test(r.text))) return []
    return (again.length ? again : [w]).flatMap(({ source }) => (source ? [{ year: w.year, when: yearOf(w), text: '', source }] : []))
  })
  const dated = rows.filter((r) => r.year !== null).sort((a, b) => a.year! - b.year! || a.rank - b.rank)
  const seen = new Set<string>()
  const strip = ({ year, when, text, source, unsure }: Moment): Moment => ({ year, when, text, source, ...(unsure ? { unsure } : {}) })
  return {
    dated: dated.filter((r) => { const k = `${r.when}|${r.text}`; if (seen.has(k)) return false; seen.add(k); return true }).map(strip),
    undated: rows.filter((r) => r.year === null).map(strip),
    quiet,
  }
}

/** With no story and only a fact or two, the facts are the story: they read as a sentence under the name, with no heading over them.
 *  Null when there's more to tell, or when one of them has a year the page doesn't already show beside the name. */
export function shortLife(p: Person): Moment[] | null {
  const { dated, undated } = lifeInOrder(p), all = [...dated, ...undated]
  if (p.story || p.sections?.length || !all.length || all.length > 2) return null
  if (dated.some((m) => !(/^Born\b/.test(m.text) && m.year === p.born?.year) && !(/^Died\b/.test(m.text) && m.year === p.died?.year))) return null
  return all
}

/** The few dates a page opens with: the birth, the death, and up to two between them that have a source. The rest is one press away. */
export function fewDates(dated: Moment[]): Moment[] {
  if (dated.length <= 4) return dated
  const born = dated.find((m) => /^(Born|Baptized)\b/.test(m.text)), died = [...dated].reverse().find((m) => /^Died\b/.test(m.text))
  const between = dated.filter((m) => m !== born && m !== died && !/^(Born|Baptized|Died|Buried)\b/.test(m.text))
  const sure = between.filter((m) => m.source), from = sure.length > 1 ? sure : between, want = 4 - Number(!!born) - Number(!!died)
  // Spread over the life, so it isn't two years in a row.
  const mid = from.length <= want ? from : Array.from({ length: want }, (_, i) => from[Math.round((i * (from.length - 1)) / Math.max(1, want - 1))])
  const keep = new Set([born, died, ...mid])
  return dated.filter((m) => keep.has(m))
}

/** The start of a long story, up to the end of a sentence, and what's left of it. About sixty words is what somebody reads before deciding. */
export function opening(text: string, most = 75, about = 45): [string, string] {
  if (text.split(/\s+/).length <= most) return [text, '']
  const parts = text.match(/[^.!?]+[.!?]+["”’)]*(\s+|$)|[^.!?]+$/g) ?? [text]
  let n = 0, i = 0
  while (i < parts.length && n < about) n += parts[i++].trim().split(/\s+/).length
  // An initial or "St." isn't the end of a sentence.
  while (i < parts.length && /(^|\s)(\p{Lu}|St|Mr|Mrs|Dr|Rev|Capt|no)\.\s*$/u.test(parts[i - 1])) i++
  return [parts.slice(0, i).join('').trim(), parts.slice(i).join('').trim()]
}
