import { type Family, manOrWoman, saysMarried } from './family.ts'
import type { Person } from './types.ts'

/**
 * Who somebody is to Conor, in words. Every view and both sizes say it with these, so "Conor's grandmother" reads the same everywhere.
 * The site has one password and can't tell who's looking, so nobody here is ever "you". The name comes from the family file.
 */
export type Role = 'father' | 'mother' | 'parent' | null

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
/** "About 1891" in the middle of a sentence. */
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
/** "Christoffer’s", "James’s". */
export const own = (name: string) => `${name}’s`

/** The person everybody else is related to: "Conor". */
export const middleName = (f: Pick<Family, 'get'>) => first(f.get('you'))
const conor = (p: Person) => p.ownName ?? p.name.short
const first = (p: Person | undefined) => (p?.id === 'you' ? conor(p).split(' ')[0] : p?.name.known ? p.name.first || p.name.short : '')
/** One word for somebody in a sentence: "Mari". Without a name it's nothing, so say something else. */
export const firstName = (p: Person | undefined) => first(p)
/** "Conor’s". */
export const whose = (f: Pick<Family, 'get'>) => own(middleName(f))

/** The word for a parent so many steps back: "father", "2nd great-grandmother". A parent without a role stays "grandparent". */
export function relationWord(back: number, role: Role): string {
  if (back <= 0) return ''
  const base = role ?? 'parent', greats = back - 2
  return back === 1 ? base : greats === 0 ? `grand${base}` : greats === 1 ? `great-grand${base}` : `${nth(greats)} great-grand${base}`
}
/** The relation on its own: "Grandmother", "8th great-grandfather", "Aunt". For search, and wherever it's already clear whose. */
export function kinWord(f: Pick<Family, 'line'>, p: Person): string {
  if (p.id === 'you') return ''
  if (p.relation) return cap(p.relation.replace(/, in the tree$/, ''))
  const steps = f.line(p.id)
  return steps.length ? cap(relationWord(steps.length - 1, steps[steps.length - 1].role)) : 'In the family'
}

/** From here back a count is easier to hold than "3rd great-grandmother". */
export const FAR = 5
/** "Conor’s grandmother", and from five generations back "10 generations back". A line somebody married into keeps its own words. */
export function kin(f: Pick<Family, 'line' | 'get'>, p: Person): string {
  if (p.id === 'you') return ''
  if (p.back !== null && p.back >= FAR) return `${p.back} generations back`
  const word = kinWord(f, p)
  return /^(Married|An?|In) /.test(word) ? word : `${whose(f)} ${lower(word)}`
}
/** Which of Conor's parents somebody comes through, or null when it's both, or neither. */
export function side(f: Pick<Family, 'get'>, p: Person): 'father' | 'mother' | null {
  if (!p.back) return null
  const on = (f.get('you')?.parents ?? []).filter((q) => {
    let level = q.id ? [f.get(q.id)] : []; const seen = new Set<string>()
    while (level.length) { if (level.includes(p)) return true; level = level.flatMap((x) => x?.parents.map((y) => f.get(y.id)) ?? []).filter((x) => x && !seen.has(x.id) && seen.add(x.id)) }
    return false
  })
  return on.length === 1 && on[0].role !== 'parent' ? on[0].role : null
}
/** The line under a name: "10 generations back, on Conor’s father’s side". Close family needs no side. */
export function kinLine(f: Pick<Family, 'line' | 'get'>, p: Person): string {
  const s = p.back !== null && p.back >= FAR ? side(f, p) : null
  return `${kin(f, p)}${s ? `, on ${whose(f)} ${own(s)} side` : ''}`
}
/** The same words inside a sentence. A name keeps its capital. */
export const kinInside = (f: Pick<Family, 'line' | 'get'>, p: Person) => { const k = kin(f, p); return k.startsWith(whose(f)) ? k : lower(k) }
/** "From Christoffer to Conor", over the red line. */
export const fromTo = (f: Pick<Family, 'get'>, p: Person) => `From ${firstName(p) || 'here'} to ${middleName(f)}`
export const ledTo = (f: Pick<Family, 'get'>) => `Everyone who led to ${middleName(f)}`
/** Over one generation in a list: "Conor’s grandparents", "10 generations back". */
export const generation = (f: Pick<Family, 'get'>, back: number) => (back >= FAR ? `${back} generations back` : `${whose(f)} ${relationWord(back, 'parent')}s`)

/** What to call somebody in a sentence. With no name to use, it's the relation. */
export const callThem = (p: Person) => (p.id === 'you' ? conor(p) : p.name.known ? p.name.short : cap(p.relation) || 'Somebody')
/** What to print where a name goes. The short name, or the full one when two people share the short one. Somebody nobody could name is
 *  what we do know: "Wife of Amos Merrow". */
export function nameFor(f: Family, p: Person): string {
  if (p.id === 'you') return conor(p)
  if (p.name.known) return f.shared.has(p.name.short) ? p.name.full : p.name.short
  const is = manOrWoman(f, p), wed = p.spouses.map((id) => f.get(id)).find((w) => w?.name.known && (saysMarried(p, w) || saysMarried(w, p)))
  if (wed && is) return `${is === 'man' ? 'Husband' : 'Wife'} of ${wed.name.short}`
  const kid = f.children(p.id).find((k) => k.name.known && k.id !== 'you'), as = kid?.parents.find((q) => q.id === p.id)?.role
  return kid ? `${cap(as ?? 'parent')} of ${kid.name.short}` : kinWord(f, p)
}
