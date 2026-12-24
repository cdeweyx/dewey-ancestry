import type { Family } from './family.ts'
import { mainPlace } from './family.ts'
import type { Person } from './types.ts'

const FOLD: Record<string, string> = { ø: 'o', å: 'a', æ: 'ae', ð: 'd', þ: 'th', ß: 'ss', ł: 'l' }
export const fold = (s: string) => s.toLowerCase().replace(/[øåæðþßł]/g, (c) => FOLD[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’.]/g, '')
const words = (s: string) => fold(s).split(/[^a-z0-9×]+/).filter(Boolean)

export interface Hit { person: Person; score: number; why: string }
interface Entry { person: Person; name: string[]; place: string[]; relation: string[]; years: string }
export type Index = Entry[]

export function buildIndex(f: Family): Index {
  return f.shown.filter((p) => p.name.known).map((p) => ({
    person: p,
    name: words(p.name.full + ' ' + p.name.short),
    place: words(p.places.map((s) => s.name).join(' ')),
    relation: words(f.relation(p).replace('Your ', '')),
    years: [p.born?.text, p.died?.text].filter(Boolean).join(' '),
  }))
}

/** One wrong, missing, extra or swapped letter. Enough for "Jospehine", not so much that short names all match. */
export function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (i === a.length && i === b.length) return true
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

function word(q: string, e: Entry): [number, string] {
  if (e.name.includes(q)) return [10, 'name']
  if (e.name.some((w) => w.startsWith(q))) return [7, 'name']
  if (/^\d{3,4}$/.test(q) && e.years.includes(q)) return [6, 'year']
  if (q.length > 3 && e.name.some((w) => near(q, w) || near(q, w.slice(0, q.length)))) return [4, 'name']
  if (e.place.some((w) => w.startsWith(q)) && q.length > 2) return [3, 'place']
  if (e.relation.some((w) => w.startsWith(q)) && q.length > 3) return [2, 'relation']
  return [0, '']
}

/** Every word has to match something. Closest relatives first when two people match equally well. */
export function search(index: Index, query: string, limit = 40): Hit[] {
  const qs = words(query)
  if (!qs.length) return []
  const hits: Hit[] = []
  for (const e of index) {
    let score = 0
    let why = 'name'
    for (const q of qs) {
      const [s, w] = word(q, e)
      if (!s) { score = 0; break }
      score += s
      if (w === 'place') why = e.person.places.find((x) => words(x.name).some((t) => t.startsWith(q)))?.name ?? mainPlace(e.person) ?? ''
      else if (w === 'relation' && why === 'name') why = ''
    }
    if (score) hits.push({ person: e.person, score: score / qs.length, why: why === 'name' ? '' : why })
  }
  return hits.sort((a, b) => b.score - a.score || (a.person.back ?? 3) - (b.person.back ?? 3) || (b.person.born?.year ?? 0) - (a.person.born?.year ?? 0)).slice(0, limit)
}
