import { type Family, closeness, firstName, namedIn } from './family.ts'
import type { Person } from './types.ts'
import { heading, middleName, relationWord } from './words.ts'

export interface Group { say: string; people: Person[] }
const BESIDE = ['', 'Nieces and Nephews', 'Aunts, Uncles and Cousins']
const and = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0] ?? '')

/** The whole family by generation, closest first: Conor with any brothers and sisters, then whoever leads to them, then everybody beside the line. Whoever married in comes right after the person they married. */
export function generations(f: Family): Group[] {
  const me = f.get('you'), last = Math.max(...f.people.map((p) => p.back ?? 0)), out: Group[] = []
  if (f.local) {
    for (let n = 0; n <= last; n++) out.push({ say: n ? heading(relationWord(n, 'parent')) + 's' : 'Starting person', people: f.people.filter(p => p.back === n) })
    if (f.beside.length) out.push({ say: 'Others in the file', people: f.beside })
    return out
  }
  const near = new Map(f.beside.filter((p) => f.shown.includes(p)).map((p) => [p, closeness(f, p)])), wed = new Map<Person, Person[]>()
  // "Married to" somebody who's on the page, or "A partner of" them: they go together, whichever part that person is in.
  for (const p of [...near.keys()]) {
    const to = /^(Married to|A partner of) /.test(p.relation) ? namedIn(f, p) ?? p.spouses.map((id) => f.get(id)).find((x) => x && f.shown.includes(x)) : undefined
    if (to && to !== p && f.shown.includes(to) && !/^(Married to|A partner of) /.test(to.relation)) { wed.set(to, [...(wed.get(to) ?? []), p]); near.delete(p) }
  }
  const theirs = (p: Person) => wed.get(p) ?? [], put = (say: string, people: Person[], apart = false) => { if (people.length) out.push({ say, people: apart ? [...people, ...people.flatMap(theirs)] : people.flatMap((p) => [p, ...theirs(p)]) }) }
  // A cousin's child stands right after that cousin, and not after everybody else's.
  const under = (ps: Person[]) => { const out: Person[] = []; for (const p of ps) { const at = near.get(p)! % 1 > 0.7 ? out.findIndex((x) => p.parents.some((q) => q.id === x.id)) : -1; out.splice(at < 0 ? out.length : at + 1, 0, p) } return out }
  const beside = (n: number, on: (at: number) => boolean) => under([...near].filter(([, at]) => Math.floor(at) === n && on(at)).sort(([a, x], [b, y]) => x - y || (a.born?.year ?? 9999) - (b.born?.year ?? 9999)).map(([p]) => p))
  const own = beside(1, (at) => at < 1.5)
  if (me) put(own.length > 3 ? `${middleName(f)}, Brothers and Sisters` : and([middleName(f), ...own.map((p) => firstName(p) || p.name.short)]), [me, ...own])
  // In each generation his father's side comes first, and couples stay together.
  let level = me ? [me] : []; const seen = new Set<Person>()
  for (let n = 1; n <= last; n++) {
    level = level.flatMap((p) => p.parents.flatMap((q) => f.get(q.id) ?? [])).filter((p) => p.back === n && !seen.has(p) && seen.add(p))
    put(`${heading(relationWord(n, 'parent'))}s`, [...level, ...f.people.filter((p) => p.back === n && !seen.has(p) && seen.add(p))].filter((p) => f.shown.includes(p)), n === 1) // his two parents stand together, and whoever married one of them comes after
    put(BESIDE[n] ?? 'Their Families', beside(n, (at) => n > 1 || at >= 1.5))
  }
  const there = new Set(out.flatMap((g) => g.people)); put('More of the Family', [...near.keys()].filter((p) => !there.has(p)))
  return out
}
