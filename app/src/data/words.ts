import { areMarried, type Family, firstName, manOrWoman, namedIn, siblings } from './family.ts'
import type { Label, Person, When } from './types.ts'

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

const DAY = /(?:January|February|March|April|May|June|July|August|September|October|November|December)(?: \d{1,2}(?!\d))?/
/** A year, with the word that belongs to it: "about 1650", "after 1920". Never the plain year when the file only knows a side of it. */
export function yearOf(w: When): string {
  const said = w.text.replace(/^(baptized |by (?=about ))/i, '').replace(new RegExp(`${DAY.source},? `, 'g'), '').trim()
  return /\d{3}/.test(said) ? said : `${w.about ? 'about ' : ''}${w.year}`
}
/** What the file has besides the year: "May 4", or "in May" when it only knows the month, or "before June". It goes in the list of dates, beside its year. */
export const dayOf = (w: When) => { const m = new RegExp(`(?:\\b([Bb]efore|[Aa]fter|[Aa]bout) )?(${DAY.source})`).exec(w.text); return !m ? '' : m[1] ? `${lower(m[1])} ${m[2]}` : / \d/.test(m[2]) ? m[2] : `in ${m[2]}` }
/** "1891 to 1972", "Born about 1650", "1853 to after 1920", or "Dates not known". Years only, and never a guess at the missing half. */
export function lifespan(p: Person): string {
  if (p.living) return p.born ? `Born ${yearOf(p.born)}` : 'Living'
  const b = p.born && yearOf(p.born), d = p.died && yearOf(p.died)
  return b && d ? `${cap(b)} to ${d}` : b ? `Born ${b}` : d ? `Died ${d}` : 'Dates not known'
}
/** How sure we are of the years at the top of a page: the less certain of the two, or nothing when both are on record. Nothing for anybody living, or as close as a grandparent, an aunt or a cousin: the family knows those dates. */
const LESS: Label[] = ['Probably', 'In the family tree', 'Family story', "We don't know"]
/** "By about 1590" is a guess in its own words already, so it doesn't get "Probably" too. */
const guess = (w: When) => /^by about /i.test(w.text)
/** A line that says nothing the top of the page doesn't: "Born." or "Died before 1773.", with that same year up there. A different year, a day or a place is something new.
 *  "Born. We don't know where." is one too, since the page ends with a sentence that says so. */
export function saysNothing(p: Person, l: { text: string; year?: number | null }): boolean {
  const m = /^(Born|Died)(?: (?:in )?((?:(?:by|about|before|after) )*\d{4}))?\.?( We don['’]t know where\.)?$/.exec(l.text.trim()), own = m && (m[1] === 'Born' ? p.born : p.died)
  // When the tree does have a place, the file's word that nobody knows stays beside it.
  if (m?.[3] && p.places.some((s) => s.kind === (m[1] === 'Born' ? 'born' : 'died'))) return false
  return !!m && (own ? (l.year ?? own.year) === own.year && (!m[2] || m[2] === yearOf(own)) : !m[2] && !l.year)
}
/** A birth or a death nobody has a place for: no place in the tree, and no line about it. */
export const nowhereFor = (p: Person, k: 'born' | 'died') => !!p[k] && !p.places.some((s) => s.kind === k) && !p.lines.some((l) => (k === 'born' ? /^Born\b/ : /^Died\b/).test(l.text) && !saysNothing(p, l))
/** What a year is known by. One that's only a year in the family tree has no label of its own, and this is the one place that says so. */
const knownBy = (p: Person, k: 'born' | 'died'): Label | undefined => p[k]?.label ?? (nowhereFor(p, k) ? 'In the family tree' : undefined)
export const sureOfYears = (p: Person): Label | null => p.living || p.near ? null : LESS[Math.max(...(['born', 'died'] as const).map((k) => { const l = knownBy(p, k); return l && !guess(p[k]!) ? LESS.indexOf(l) : -1 }))] ?? null
/** Somebody's years with how sure we are of them, wherever a page or a card says so. "Probably" goes first, where it's clear what's probable: "Probably 1912 to 2009".
 *  Any other label follows, small: "1822 to 1896" and "Family story". Faces, lists and search have `lifespan`, the years alone. */
export function yearsOf(p: Person): { years: string; label: string } {
  const years = dates(p), sure = years ? sureOfYears(p) : null
  return sure === 'Probably' ? { years: `Probably ${lower(years)}`, label: '' } : { years, label: sure === 'In the family tree' ? 'Family story' : (sure ?? '').replace("'", '’') }
}
/** The same in one piece, with a wider space and no comma: "1822 to 1896 Family story". */
export const sayYears = (p: Person) => { const { years, label } = yearsOf(p); return [years, label].filter(Boolean).join('\u2002') }
const dates = (p: Person) => (p.born || p.died ? lifespan(p) : '')

/** The label to put beside some words. "Probably" is said once: words that already say it need no label, and after a sentence that isn't in doubt it would read as if that one were. Every view uses this one rule. */
export const beside = <L extends Label | string>(label: L | null | undefined, words: string | null | undefined): L | null => (!label || (label === 'Probably' && /\bprobably\b/i.test(words ?? '')) ? null : label)

/** What each label means, for when somebody presses one. */
export const MEANS: Record<Label, string> = { 'On record': '', Probably: 'We think this is right, but no record settles it.', 'Family story': 'Somebody told it, or it’s only in a family tree.', "We don't know": 'Nobody has found it yet.', 'In the family tree': 'It’s in a family tree, and we haven’t found a record of it.' }
/** What a pressed label says: the words' own doubt when they have one, and what the label means when they don't. "On record" says nothing, since the record comes right after it. */
export const meaning = (label: Label | null | undefined, doubt?: string) => doubt || (label && MEANS[label] ? `${label === 'In the family tree' ? 'Family story' : label}. ${MEANS[label]}` : '')

/** The person everybody else is related to: "Conor". */
export const middleName = (f: Pick<Family, 'get'>) => { const p = f.get('you'); return p ? firstName(p) || conor(p).split(' ')[0] : '' }
/** A first and last name, like everybody else's. The middle one is only for searching. */
const conor = (p: Person) => { const w = (p.ownName ?? p.name.short).split(/\s+/); return w.length > 2 ? `${w[0]} ${w.at(-1)}` : w.join(' ') }
export { firstName }
/** For whoever hears the map instead of seeing it: who stands closest, in the order they stand, and where the lines go. */
export const closestSay = (f: Pick<Family, 'get' | 'children'>) => {
  const me = f.get('you'); if (!me) return ''
  const up = (p: Person) => p.parents.flatMap((q) => f.get(q.id) ?? []), parents = up(me)
  const names = [middleName(f), ...[...siblings(f, me), ...parents, ...parents.flatMap(up)].map(firstName)].filter(Boolean)
  return names.length < 2 ? '' : `Closest are ${new Intl.ListFormat('en').format(names)}. Lines lead from them back through the years to everyone before them.`
}
/** Said on the sample, and never on the real family's site. */
export const madeUpSay = (s: { madeUp: boolean; title: string }) => (s.madeUp === true ? `${s.title} are a made-up family.` : '')
/** "Conor’s". */
export const whose = (f: Pick<Family, 'get'>) => own(middleName(f))

/** The word for a parent so many steps back: "father", "2nd great-grandmother". A parent without a role stays "grandparent". */
export function relationWord(back: number, role: Role): string {
  if (back <= 0) return ''
  const base = role ?? 'parent', greats = back - 2
  return back === 1 ? base : greats === 0 ? `grand${base}` : greats === 1 ? `great-grand${base}` : `${nth(greats)} great-grand${base}`
}
const WED = /\b(wife|husband)$/i
/** The relation as the family file has it, before a repeated name gets its years. It's what `kin` and `kinWord` are made of, and what search matches. A screen uses one of those two. */
export function relationOf(f: Pick<Family, 'line' | 'get'>, p: Person): string {
  if (p.id === 'you') return ''
  // "Married to Amos Merrow" is "First wife of Amos Merrow" when the family says which.
  const to = /^Married to /.test(p.relation) ? p.spouses.map((id) => f.get(id)).find((w) => w?.name.known && [w.name.full, w.name.short].some((n) => p.relation.endsWith(` ${n}`)) && WED.test(w.spouseSays?.[p.id] ?? '')) : undefined
  if (to) return `${cap(to.spouseSays![p.id])} of ${p.relation.slice('Married to '.length)}`
  if (p.relation) return cap(p.relation.replace(/, in the tree$/, ''))
  const steps = f.line(p.id)
  return steps.length ? cap(relationWord(steps.length - 1, steps[steps.length - 1].role)) : 'In the family'
}

/** Who somebody is to Conor, at the top of their own page and in a sentence: "Conor’s grandmother", "Conor’s 14th great-grandfather", however far back. A line somebody married into keeps its own words. */
export function kin(f: Family, p: Person): string {
  if (p.id === 'you') return ''
  const word = relationOf(f, p)
  if (!/^(Married|An?|In) |\b(wife|husband) of /i.test(word)) return `${whose(f)} ${lower(word)}`
  // "A sister of Amos Merrow (1817 to 1879)", when there's another Amos Merrow.
  const to = namedIn(f, p), at = to?.name.known ? [to.name.full, to.name.short].find((n) => word.endsWith(` ${n}`)) : undefined
  return at ? `${word.slice(0, -at.length)}${nameFor(f, to!)}${f.twins.has(nameFor(f, to!)) && dates(to!) ? ` (${lower(lifespan(to!))})` : ''}` : word
}
/** The same relation without "Conor’s", to start a line with: "Grandmother", "14th great-grandfather". For a card, a list, search, the Tree and any row in a page. */
export const kinWord = (f: Family, p: Person) => { const k = kin(f, p), its = `${whose(f)} `; return cap(k.startsWith(its) ? k.slice(its.length) : k) }
/** From here back it helps to know which side somebody is on. */
const FAR = 4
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
/** The line under a name: "8th great-grandfather on Conor’s father’s side". Close family needs no side. */
export function kinLine(f: Family, p: Person): string {
  const s = p.back !== null && p.back >= FAR ? side(f, p) : null
  return s ? `${relationOf(f, p)} on ${whose(f)} ${own(s)} side` : kin(f, p)
}
/** The same words inside a sentence. A name keeps its capital. */
export const kinInside = (f: Family, p: Person) => { const k = kin(f, p); return k.startsWith(whose(f)) ? k : lower(k) }
/** "From Christoffer to Conor", over the red line. */
export const fromTo = (f: Pick<Family, 'get'>, p: Person) => `From ${firstName(p) || 'here'} to ${middleName(f)}`
export const ledTo = (f: Pick<Family, 'get'>) => `Everyone who led to ${middleName(f)}`
/** A relation as a heading: "2nd Great-Grandparent". */
export const heading = (t: string) => t.replace(/(^|[ -])\p{Ll}/gu, (x) => x.toUpperCase())
/** The heading over one generation: "Conor’s Grandparents", "Conor’s 8th Great-Grandparents". */
export const generation = (f: Pick<Family, 'get'>, back: number) => `${whose(f)} ${heading(relationWord(back, 'parent'))}s`

/** The line under a name in a list: who they are to Conor, then their years. When it names somebody else the years go first, or they'd read as that
 *  person's: "Sister, born 1999", and "Born 1973, married to Amos Merrow". */
export function underName(f: Family, p: Person): { text: string; when: boolean }[] {
  const who = kinWord(f, p), when = dates(p)
  if (!who || !when) return [{ text: who, when: false }, { text: when, when: true }].filter((x) => x.text)
  return /.\p{Lu}/u.test(who) ? [{ text: when, when: true }, { text: lower(who), when: false }] : [{ text: who, when: false }, { text: lower(when), when: true }]
}

/** What tells somebody apart when another person has the very same name: their years, or who they are when there are none. Empty for everybody else. */
export const apart = (f: Family, p: Person) => (p.id !== 'you' && f.twins.has(nameFor(f, p)) ? dates(p) || kinWord(f, p) : '')

/** A kind of picture, or what's said under one, in the words people see. The family's files call a picture of a town, a ship or a crop "From the time",
 *  and nobody could tell what time, so it says what the picture isn't. Every view gets the words here. */
export const kindWord = (kind: string) => (kind === 'From the time' ? 'Not from the family' : kind)
/** And what they mean, for when somebody presses them. */
export const NOT_OURS = 'A picture of the place or the period, not one the family kept.'

/** What to call somebody in a sentence. With no name to use, it's the relation. */
export const callThem = (p: Person) => (p.id === 'you' ? conor(p) : p.name.known ? p.name.short : cap(p.relation) || 'Somebody')
/** What the links to a census's pages say. One part can hold pages from two years, and each year's first page says its own. */
export function pagesSaid(c: { year: number; pages: { title: string }[] }): string[] {
  const years = c.pages.map((g) => Number(/\b(1[5-9]\d\d) census/.exec(g.title)?.[1] ?? c.year)), one = new Set(years).size < 2
  return years.map((y, i) => (years.indexOf(y) === i ? `See the ${y} Page` : one && years.length > 2 ? `Page ${i + 1}` : 'The Next Page'))
}
/** How wide each letter of our serif is, in hundredths of its size. Read from public/fonts/goudy.woff2, so read them again if that changes. */
const WIDE = new Map([...'a46b55c46d57e47f35g49h59i29j29k55l28m83n60o55p56q56r38s40t35u58v53w75x55y50z38æ73ø55A82B63C81D80E61F56G82H80I33J29K73L61M92N80O86P57Q84R72S60T71U82V81WWX76Y72Z57Ø86’27.26(33)33'.matchAll(/(\D)(\d\d|W)/g)].map((m) => [m[1], +m[2] || 111]))
/** How wide the longest word is, in ems, so a heading can be set small enough that no word breaks (`.who h2`). A letter it doesn't know counts as a wide one. */
export const longest = (s: string) => Math.ceil(Math.max(100, ...s.replace(/'/g, '’').normalize('NFD').replace(/\p{M}/gu, '').split(/[\s-]+/).map((w) => [...w].reduce((n, c) => n + (WIDE.get(c) ?? 86), 0) * 1.02))) / 100
/** What to print where a name goes. The short name, or the full one when two people share the short one. Somebody nobody could name is
 *  what we do know: "Wife of Amos Merrow". */
export function nameFor(f: Family, p: Person): string {
  if (p.id === 'you') return conor(p)
  if (p.name.known) return f.shared.has(p.name.short) ? p.name.full : p.name.short
  const is = manOrWoman(f, p), wed = p.spouses.map((id) => f.get(id)).find((w) => w?.name.known && areMarried(f, p, w)), said = wed?.spouseSays?.[p.id] ?? ''
  if (wed && WED.test(said)) return `${said} of ${wed.name.short}`
  if (wed && is) return `${is === 'man' ? 'Husband' : 'Wife'} of ${wed.name.short}`
  const kid = f.children(p.id).find((k) => k.name.known && k.id !== 'you'), as = kid?.parents.find((q) => q.id === p.id)?.role
  return kid ? `${cap(as ?? 'parent')} of ${kid.name.short}` : relationOf(f, p)
}
/** A photo kept with somebody that's of somebody else, where the caption says so first: "This isn't Walter". */
export const notThem = (x: { caption?: string }) => /^This isn['’]t /.test(x.caption ?? '')
/** Where a record is kept, after what it is. Nothing when that's only a note to ourselves, and a printed book is a thing, not a place. */
export const keptAt = (held?: string) => (!held || /^(not held$|printed book(;|, not opened$))/i.test(held) ? '' : /^printed book$/i.test(held) ? held : `Kept at: ${held}`)
/** A period at the end when there's none, inside a closing quote. */
export const oneStop = (t: string) => t.trim().replace(/(?<![.!?…]|[.!?…][”"’')]+)([”"]*)$/, '.$1')
