import { curly } from './marks.ts'
import type { Person, Site, Spot } from './types.ts'
import { apart, callThem, cap, kin, lower, nameFor, own } from './words.ts'
import { callsThemWed, recordWeds, saysTheyWed } from './wed.ts'
export { callThem, cap, nameFor, relationWord } from './words.ts'

export interface Step { person: Person; role: 'father' | 'mother' | 'parent' | null }

/** Why we aren't sure of one step, from a parent to their child, when there's a reason. */
export const unsureStep = (from: Person, to: Person) => to.parents.find((q) => q.id === from.id)?.unsure

export interface Family {
  local?: boolean
  site: Site
  people: Person[]
  /** relatives who aren't on the line, like an aunt or a cousin */
  beside: Person[]
  /** everyone but You, apart from living people the family file doesn't name */
  shown: Person[]
  /** Short names that more than one person has */
  shared: Set<string>
  get(id: string | null | undefined): Person | undefined
  children(id: string): Person[]
  /** Full names that more than one person has */
  twins: ReadonlySet<string>
  /** From You up to this person, closest first. Prefers a line with a source at every step. */
  line(id: string): Step[]
  /** "Conor’s grandmother". The other ways to say it are in words.ts. */
  relation(p: Person): string
  first: number
  last: number
}

/** On phones the parents always come last, nearest the thumb. */
export function suggestions(f: Family, small: boolean): Person[] {
  if (!small && f.site.desktopSuggestions) {
    const people = f.site.desktopSuggestions.map((id) => f.get(id))
    if (people.length && people.every((p): p is Person => !!p && f.shown.includes(p))) return people
  }
  const me = f.get('you'), up = (ps: Person[]) => ps.flatMap((p) => p.parents.flatMap((q) => f.get(q.id) ?? [])).filter((p, i, a) => a.indexOf(p) === i)
  if (!me) return []
  const parents = up([me]), before = up(parents)
  // Somebody living without a name isn't offered, and their own parents still are.
  return (small ? [...before, ...parents] : [...parents, ...before].slice(0, 5)).filter((p) => f.shown.includes(p))
}

export function buildFamily(site: Site): Family {
  const all = [...site.people, ...(site.relatives ?? [])]
  // Names, relations and the map's records get their curly marks here, once, so no screen, no label and nothing read aloud can miss them.
  for (const p of all) { p.relation = curly(p.relation); for (const k of ['full', 'short', 'first', 'last'] as const) if (p.name[k]) p.name[k] = curly(p.name[k]) }
  for (const r of Object.values(site.records ?? {})) r.title = curly(r.title)
  const byId = new Map(all.map((p) => [p.id, p]))
  const kids = new Map<string, Person[]>()
  for (const p of all) for (const c of p.children) { const k = byId.get(c); if (k) kids.set(p.id, [...(kids.get(p.id) ?? []), k]) }
  for (const p of all)
    for (const q of p.parents) {
      if (!q.id || !byId.has(q.id)) continue
      const list = kids.get(q.id) ?? []
      if (!list.includes(p)) list.push(p)
      kids.set(q.id, list)
    }

  // Walk up from You one step at a time, so the first way we reach someone is the shortest.
  const down = new Map<string, Step & { child: string | null }>()
  const you = byId.get('you')
  if (you) {
    down.set('you', { person: you, role: null, child: null })
    let level = [you]
    while (level.length) {
      const next: Person[] = []
      const sorted = [...level].sort((a, b) => Number(isSolid(b)) - Number(isSolid(a)))
      for (const p of sorted)
        for (const q of p.parents) {
          const parent = q.id ? byId.get(q.id) : undefined
          if (!parent || down.has(parent.id)) continue
          down.set(parent.id, { person: parent, role: q.role, child: p.id })
          next.push(parent)
        }
      level = next
    }
  }

  const line = (id: string): Step[] => {
    const out: Step[] = []
    let at = down.get(id)
    while (at) {
      out.push({ person: at.person, role: at.role })
      at = at.child ? down.get(at.child) : undefined
    }
    return out.reverse()
  }

  const shown = all.filter((p) => !p.living || (p.name.known && p.id !== 'you'))
  const times = new Map<string, number>(); for (const p of all) if (p.name.known) times.set(p.name.short, (times.get(p.name.short) ?? 0) + 1)
  const shared = new Set([...times].filter(([, n]) => n > 1).map(([s]) => s))
  const years = site.people.filter((p) => !p.living).flatMap((p) => (p.born ? [p.born.year] : []))
  const fulls = new Map<string, number>(); for (const p of all) if (p.name.known && p.id !== 'you') fulls.set(p.name.full, (fulls.get(p.name.full) ?? 0) + 1)
  const f: Family = {
    site,
    people: site.people,
    beside: site.relatives ?? [],
    shown,
    shared,
    twins: new Set([...fulls].filter(([, n]) => n > 1).map(([s]) => s)),
    get: (id) => (id ? byId.get(id) : undefined),
    children: (id) => kids.get(id) ?? [],
    line,
    relation: (p) => kin(f, p),
    first: years.length ? Math.min(...years) : 1500,
    last: years.length ? Math.max(...years) : 1950,
  }
  return f
}

export const isSolid = (p: Person) => p.living || p.back === null || p.proof?.level === 'solid'

export { lifespan } from './words.ts'

/** The place that says the most about where somebody lived: the home we know best, then where they were born, baptized or died. */
export function mainSpot(p: Person): Spot | null {
  const near = ['town', 'near', 'county', 'region']
  const best = (k: string) => p.places.filter((s) => s.kind === k).sort((a, b) => Number(b.lat != null) - Number(a.lat != null) || near.indexOf(a.close ?? 'region') - near.indexOf(b.close ?? 'region'))[0]
  const all = ['home', 'born', 'baptized', 'died'].flatMap((k) => best(k) ?? [])
  return all.find((s) => s.lat != null) ?? all[0] ?? p.places[0] ?? null
}
export const mainPlace = (p: Person): string | null => mainSpot(p)?.name ?? null
/** Where the flight stops for somebody, and what it says there, so a home never reads as a birthplace. */
export function stopAt(p: Person) {
  const s = mainSpot(p)
  if (!s || s.lat == null || s.lon == null) return undefined
  const did = ({ home: 'lived', born: 'born', baptized: 'baptized', died: 'died' } as Record<string, string>)[s.kind]
  // A home has its own year, since the map beside it shows the year they were born.
  const when = s.kind === 'home' && s.year ? (s.about ? `, about ${s.year}` : `, ${s.year}`) : ''
  return { lat: s.lat, lon: s.lon, name: s.name, close: s.close ?? 'region', say: `${did ? did + ' ' : ''}${s.close === 'near' ? 'near' : 'in'} ${s.name}${when}` }
}

/** "Born in Merrow Harbor, Maine" or "Lived near Little Fen, Ohio". The verb is always there, so a home never reads as a birthplace. */
export function sayPlace(s: Spot | null | undefined): string | null {
  if (!s) return null
  const did = ({ home: 'Lived', born: 'Born', baptized: 'Baptized', died: 'Died', buried: 'Buried' } as Record<string, string>)[s.kind]
  return did ? `${did} ${s.close === 'near' ? 'near' : 'in'} ${s.name}` : s.name
}

const parentSets = new WeakMap<Site, { mothers: Set<string>; fathers: Set<string> }>()
/** Everyone some page names as a mother, and as a father. Worked out once. */
function parentsIn(site: Site) {
  let r = parentSets.get(site)
  if (!r) {
    r = { mothers: new Set(), fathers: new Set() }
    for (const k of [...site.people, ...(site.relatives ?? [])]) for (const q of k.parents) if (q.id && q.role !== 'parent') (q.role === 'mother' ? r.mothers : r.fathers).add(q.id)
    parentSets.set(site, r)
  }
  return r
}
/** What a record that joins somebody to a parent calls them, on their own line of it: `"Ada", Daughter, 12`. */
const calledIn = (p: Person) => { const first = p.name.known ? p.name.first.toLowerCase() : ''; return first ? p.parents.flatMap((q) => (q.says ?? '').split(' / ')).filter((l) => /"([^"]*)"/.exec(l)?.[1].toLowerCase().includes(first)).map((l) => /",\s*(son|daughter)\b/i.exec(l)?.[1] ?? '').join(' ') : '' }
/** What a line of their own opens by calling them: "Son of Ada and Tom Merrow", "Youngest daughter of Ada Merrow". */
const ownWord = (p: Person) => p.lines.map((l) => /^(?:(?:first|second|third|oldest|eldest|youngest|only|middle) )?(son|daughter) of\b/i.exec(l.text)?.[1] ?? '').join(' ')
/** From how the family file speaks of them: as somebody's father or mother, as an uncle, a sister, or as a son in a census or on their own page. Null when it never says, and never from a first name. */
export function manOrWoman(f: Pick<Family, 'site'>, p: Person): 'man' | 'woman' | null {
  if (p.local) return null
  if (p.id === 'you') return 'man' // everybody else is somebody's relation in the file, and Conor is who they're related to
  const { mothers, fathers } = parentsIn(f.site), r = `${p.relation.split(/, | of /)[0]} ${calledIn(p)} ${ownWord(p)}`
  if (fathers.has(p.id) || /father|uncle|brother|nephew|\bson\b/i.test(r)) return 'man'
  return mothers.has(p.id) || /mother|aunt|sister|niece|daughter/i.test(r) ? 'woman' : null
}
/** Names somebody had by marriage, or that a child of theirs has, each with the words that say how. Only for women, since here it's
 *  the wife's name that changes. We say "married" only when the file does. */
export function otherNames(f: Pick<Family, 'site' | 'get' | 'children'>, p: Person): { last: string; say: string }[] {
  const { mothers, fathers } = parentsIn(f.site)
  const she = mothers.has(p.id) || /mother|aunt|sister/i.test(p.relation) || p.spouses.some((id) => fathers.has(id))
  // Somebody living shows and matches by the name they were born with, and nothing else.
  if (!she || !p.name.known || p.living || p.birthNameOnly) return []
  const out = new Map<string, string>()
  for (const id of p.spouses) {
    const s = f.get(id); if (!s?.name.last || s.name.last === p.name.last) continue
    const both = f.children(p.id).filter((k) => k.parents.some((q) => q.id === id)).length
    out.set(s.name.last, areMarried(f, p, s) ? `married ${s.name.last}` : `${both ? `had ${both === 1 ? 'a child' : 'children'} ` : ''}with ${callThem(s)}`)
  }
  for (const k of f.children(p.id)) if (k.id !== 'you' && k.name.last && k.name.last !== p.name.last && !out.has(k.name.last)) out.set(k.name.last, `mother of ${callThem(k)}`)
  return [...out].map(([last, say]) => ({ last, say }))
}
/** Whose child somebody is, to tell apart two people with one name: "Son of Thomas and Ada Merrow". */
export function childOf(f: Family, p: Person): string {
  const known = p.parents.map((q) => (q.id ? f.get(q.id) : undefined)).filter((q): q is Person => !!q?.name.known)
  if (!known.length) return ''
  const who = known.length > 1 && known[0].name.last && known[0].name.last === known[1].name.last ? `${firstName(known[0])} and ${known[1].name.short}` : known.map((q) => q.name.short).join(' and ')
  const is = manOrWoman(f, p)
  return `${is === 'man' ? 'Son' : is === 'woman' ? 'Daughter' : 'Child'} of ${who}`
}
/** The one name they went by, for somewhere small. It's the start of the short name the family uses, so it's never a second name for the same person. */
export const firstName = (p: Person) => p.local ? p.name.full : (p.id === 'you' ? p.ownName ?? '' : p.name.known ? p.name.short : '').split(' ')[0]
const firsts = new WeakMap<Site, Set<string>>()
/** The tree pairs some couples only because they had a child. "Married" needs a line that says so about these two: the word itself with the other
 *  one's first name, or "his wife" or "her husband" with it, when the line is about the two of them. */
export function saysMarried(f: Pick<Family, 'site'>, a: Person, b: Person): boolean {
  const all = firsts.get(f.site) ?? firsts.set(f.site, new Set([...f.site.people, ...(f.site.relatives ?? [])].map((p) => p.name.first).filter(Boolean))).get(f.site)!
  const can = (who: 'a' | 'b', word: 'his' | 'her') => manOrWoman(f, who === 'a' ? a : b) !== (word === 'his' ? 'woman' : 'man')
  if (/^Married to\b/.test(a.relation) && saysTheyWed(a.relation, a.name, b.name, (w) => all.has(w))) return true
  return [...a.lines, ...(a.story ? [a.story] : [])].some((l) => saysTheyWed(l.text, a.name, b.name, (w) => all.has(w)) || callsThemWed(l.text, a.name, b.name, (w) => all.has(w), can))
}

/** Whether two people were husband and wife: the family says so itself, or a line, a record or a gravestone does. A record counts when it's how we know one of
 *  their children is theirs, or when one of them is in its picture. */
export function areMarried(f: Pick<Family, 'site' | 'children'>, a: Person, b: Person): boolean {
  const said = a.spouseSays?.[b.id] ?? b.spouseSays?.[a.id]
  if (said) return /\b(wife|husband|spouse|married)\b/i.test(said) && !/\b(not|never)\b/i.test(said)
  if (a.wed?.includes(b.id) || b.wed?.includes(a.id) || saysMarried(f, a, b) || saysMarried(f, b, a)) return true
  const both = f.children(a.id).flatMap((k) => (k.parents.some((q) => q.id === b.id) ? k.parents.filter((q) => q.id === a.id || q.id === b.id).map((q) => q.says) : []))
  return [...both, ...[a, b].flatMap((p) => p.pictures.map((x) => x.reads))].some((t) => t && recordWeds(t, a.name, b.name))
}
/** What to call `w` on p's page, or nothing when nobody says they were married. The family's own words win. */
export const spouseWord = (f: Pick<Family, 'site' | 'children'>, p: Person, w: Person) => p.spouseSays?.[w.id] ?? (areMarried(f, p, w) ? { man: 'Husband', woman: 'Wife', '': 'Spouse' }[manOrWoman(f, w) ?? ''] : '')

/** Whether two people had one parent in common and not the other. Both parents of each have to be known, or the family has to say it. Somebody's half-brother is
 *  one to that person's full brothers and sisters too. */
export function areHalf(f: Family, a: Person, b: Person): boolean {
  const known = (p: Person) => p.parents.flatMap((q) => (q.id && f.get(q.id) ? [q.id] : [])), x = known(a), y = known(b)
  if (x.length > 1 && y.length > 1) return x.filter((id) => y.includes(id)).length === 1
  return [[a, y, b], [b, x, a]].some(([half, theirs, other]) => {
    const of = /\bhalf-(brother|sister)/i.test((half as Person).relation) ? namedIn(f, half as Person) : undefined
    return !!of && (of === other || known(of).length > 1 && known(of).every((id) => (theirs as string[]).includes(id)))
  })
}
/** "Brother", or "Half-sister". */
export const siblingWord = (f: Family, p: Person, x: Person) => { const w = { man: 'Brother', woman: 'Sister', '': 'Brother or sister' }[manOrWoman(f, x) ?? '']; return areHalf(f, p, x) ? `Half-${lower(w)}` : w }

/** For somebody who isn't on the map: the closest person who is. */
export function nearestOnMap(f: Family, p: Person): Person | null {
  if (f.people.includes(p)) return p
  const seen = new Set([p.id]); let level = [p]
  while (level.length) {
    const next: Person[] = []
    for (const a of level) for (const id of [...a.parents.map((q) => q.id), ...a.children, ...a.spouses, ...f.children(a.id).map((k) => k.id)]) {
      const b = id && !seen.has(id) ? f.get(id) : undefined
      if (b) { seen.add(b.id); next.push(b) }
    }
    const on = next.find((b) => f.people.includes(b)); if (on) return on
    level = next
  }
  return null
}

/** Everybody who shares a parent with them, oldest first. */
export const siblings = (f: Pick<Family, 'children'>, p: Person): Person[] => byBirth([...new Set(p.parents.flatMap((q) => (q.id ? f.children(q.id) : [])))].filter((x) => x.id !== p.id))
/** Oldest first, and whoever has no year after them, in the order the family file has them. */
export const byBirth = (ps: Person[]) => [...ps].sort((a, b) => (a.born?.year ?? 9999) - (b.born?.year ?? 9999))

/** How near somebody is to You, for putting close family first: 1 for a parent, then a brother or sister, a grandparent, an aunt, a cousin.
 *  Everybody off the line is placed by the ancestor they share with you, so aunts and cousins farther out keep pace with the people they
 *  come from. A husband or wife sits right after whoever they married. */
export function closeness(f: Pick<Family, 'get'>, p: Person, deep = true): number {
  if (p.id === 'you') return 0
  if (p.back !== null) return p.back
  const seen = new Set([p.id])
  for (let level = [p], up = 1; level.length; up++) {
    const over = level.flatMap((x) => x.parents.flatMap((q) => { const y = f.get(q.id); return y && !seen.has(y.id) ? [y] : [] }))
    const near = Math.min(...over.map((x) => x.back ?? Infinity))
    // A cousin's child, and that child's child, stay in the generation they branch off from: each step down is nearer the next one and never reaches it.
    if (near < Infinity) return near + (up < 2 ? 0.2 : 1 - 0.4 / 2 ** (up - 2))
    for (const x of over) seen.add(x.id)
    level = over
  }
  const wed = deep ? Math.min(...p.spouses.flatMap((id) => { const s = f.get(id); return s ? [closeness(f, s, false)] : [] })) : Infinity
  return wed < Infinity ? wed + 0.05 : byWords(p.relation.toLowerCase())
}
/** Only the relation in words to go on, because the family file doesn't say who their parents were. */
function byWords(r: string): number {
  const many = (r.match(/great/g) ?? []).length, n = Number(/(\d+)/.exec(r)?.[1] ?? ['first', 'second', 'third', 'fourth'].findIndex((w) => r.includes(w)) + 1) || 1
  if (/^an? /.test(r)) return 8 // "A sister of" somebody farther back
  if (/aunt|uncle/.test(r)) return 2.2 + (/\d/.test(r) ? n : many)
  if (/cousin/.test(r)) return n + 1.6
  if (/niece|nephew/.test(r)) return 1.6
  if (/sister|brother|sibling/.test(r)) return 1.2
  return 9
}

/** Somebody in the family around one person, and what they are to them. Nobody stands for somebody we know was there and can't name. */
export interface Near { person: Person; name: string; role: string }
/** One row, or a line that opens several: "7 Brothers and Sisters". */
/** The relative somebody's relation names: "A sister of Amos Merrow", "Great-uncle, Amos's brother". */
export function namedIn(f: Family, p: Person): Person | undefined {
  const parents = p.parents.flatMap((q) => f.get(q.id) ?? []), near = [...siblings(f, p), ...p.spouses.flatMap((id) => f.get(id) ?? []), ...parents, ...f.children(p.id)].filter((x) => x.name.known && x.id !== 'you')
  const named = (all: Person[]) => all.filter((x) => [x.name.full, x.name.short].some((n) => p.relation.endsWith(` ${n}`)))
  // A father and a son can share a name, so "A daughter of" somebody looks among the parents before the brothers.
  const born = /^an? (son|daughter|child) of /i.test(p.relation) ? named(parents.filter((x) => x.name.known && x.id !== 'you')) : [], of = born.length ? born : named(near), whose = /, (.+)['’]s? [\w-]+$/.exec(p.relation)?.[1]
  const all = of.length ? of : whose ? near.filter((x) => firstName(x) === whose || x.name.short === whose) : []
  return all.find((x) => x.back !== null) ?? all[0]
}
/** From Conor to anybody. Somebody beside the line reaches it through the relative their relation names, or else through whoever is closest to it. */
export function toConor(f: Family, p: Person, been: ReadonlySet<string> = new Set()): Step[] {
  const own = f.line(p.id); if (own.length) return own
  const seen = new Set([...been, p.id]), me: Step = { person: p, role: null }, to = namedIn(f, p)
  if (to && !seen.has(to.id)) { const rest = toConor(f, to, seen); if (rest.length) return [...rest, me] }
  let level: Person[][] = [[p]]; const met = new Set([p.id])
  while (level.length) {
    const next: Person[][] = []
    for (const way of level) { const x = way[way.length - 1]; for (const y of [...siblings(f, x), ...x.spouses.flatMap((id) => f.get(id) ?? []), ...x.parents.flatMap((q) => f.get(q.id) ?? []), ...f.children(x.id)]) if (!met.has(y.id)) { met.add(y.id); next.push([...way, y]) } }
    const on = next.filter((w) => f.line(w[w.length - 1].id).length).sort((a, b) => f.line(a[a.length - 1].id).length - f.line(b[b.length - 1].id).length)[0]
    if (on) return [...f.line(on[on.length - 1].id), ...on.slice(0, -1).reverse().map((person) => ({ person, role: null }))]
    level = next
  }
  return []
}

export type Kin = Near | { more: string; rows: Near[] }
const ORDER = ['father', 'mother', 'parent']
/** With more rows than this, brothers, sisters and the other children wait behind one line each. */
const MANY = 6
/** The people around somebody: the family they were born into, the family they had, and with a big family the rest of it, folded by kind.
 *  Whoever leads to Conor always shows. With the red line right under them, `line` leaves that one to it, so nobody is named twice in a row. */
export function around(f: Family, p: Person, line = false): Kin[][] {
  const row = (person: Person, role: string): Near => ({ person, name: nameFor(f, person), role: [role, person.born || person.died ? lower(apart(f, person)) : ''].filter(Boolean).join(', ') })
  /** The same when what they are names somebody else. The dates go first, or they'd read as that person's: "Born about 1854, had a son with Amos". */
  const named = (person: Person, role: string): Near => { const when = person.born || person.died ? apart(f, person) : ''; return { person, name: nameFor(f, person), role: when ? `${when}, ${/^(Had|With)\b/.test(role) ? lower(role) : role}` : role } }
  // File imports describe links, not genders, marriages or which parent had a particular role.
  if (p.local) {
    const linked = (ids: string[], label: string) => ids.map(id => row(f.get(id)!, label))
    return [
      [...linked(p.parents.flatMap(q => q.id ?? []), 'Parent'), ...siblings(f, p).map(x => row(x, 'Sibling'))],
      [...linked(p.spouses, 'Family link'), ...linked(p.children, 'Child')],
    ].filter(group => group.length)
  }
  const steps = toConor(f, p), next = steps[steps.length - 2]?.person, rest: Kin[] = []
  const up: Kin[] = [], down: Kin[] = [], first = firstName(p) || 'them'
  // A parent nobody knows leaves no gap.
  for (const q of [...p.parents].sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))) {
    const who = f.get(q.id)
    if (who) up.push(row(who, cap(q.role === 'parent' ? { man: 'father', woman: 'mother', '': 'parent' }[manOrWoman(f, who) ?? ''] : q.role)))
  }
  const sibs = siblings(f, p), kids = byBirth(f.children(p.id))
  const sib = sibs.map((x) => row(x, siblingWord(f, p, x)))
  const many = up.length + sibs.length + p.spouses.length + kids.length > MANY
  const more = sib.filter((x) => x.person !== next)
  if (many && more.length > 1) {
    up.push(...sib.filter((x) => x.person === next))
    // The ones who had only one parent in common have a line of their own, so neither line says too much.
    for (const half of [false, true]) {
      const some = more.filter((x) => x.role.startsWith('Half-') === half), all = (r: string) => some.every((x) => x.role.split(',')[0] === (half ? `Half-${lower(r)}` : r)), other = sib.some((x) => x.person === next && x.role.startsWith('Half-') === half)
      if (some.length < 2) { up.push(...some); continue }
      up.push({ more: `${some.length} ${other ? 'Other ' : ''}${half ? 'Half-' : ''}${all('Brother') ? 'Brothers' : all('Sister') ? 'Sisters' : 'Brothers and Sisters'}`, rows: some })
    }
  } else up.push(...sib)

  // Conor's own line runs through one child, who always shows.
  const child = kids.map((k) => { const word = { man: 'Son', woman: 'Daughter', '': 'Child' }[manOrWoman(f, k) ?? '']; return row(k, word) })
  const seen = !many || child.length < 3 ? child : child.filter((k) => k.person === next)
  const folded = child.filter((k) => !seen.includes(k)), here = seen.filter((k) => !line || k.person !== next)
  if (folded.length) rest.push({ more: `${folded.length} ${seen.length ? 'Other ' : ''}Children`, rows: folded })
  // The tree pairs some couples only because they had a child, so nobody is a husband or a wife until a record or the family says so.
  // Until then they're that child's mother or father, and the child comes first, so the name isn't a riddle.
  const wed: Kin[] = [], other: Kin[] = [], beside = new Map<Person, Kin[]>()
  for (const w of p.spouses.flatMap((id) => f.get(id) ?? [])) {
    const word = spouseWord(f, p, w); if (word) { wed.push(row(w, word)); continue }
    const both = [...seen, ...folded].map((k) => k.person).find((k) => k.parents.some((q) => q.id === w.id) && firstName(k)), as = both?.parents.find((q) => q.id === w.id)!.role
    const is = as === 'parent' ? { man: 'father', woman: 'mother', '': 'parent' }[manOrWoman(f, w) ?? ''] : as
    if (!both) { other.push(named(w, `With ${first}`)); continue }
    // "William's mother" is a riddle on William's own page, and so is a child who's only named further down, by the red line.
    const riddle = (line && both === next) || [p, ...p.parents.flatMap((q) => f.get(q.id) ?? [])].some((x) => firstName(x) === firstName(both))
    const they = named(w, riddle ? `Had a ${{ man: 'son', woman: 'daughter', '': 'child' }[manOrWoman(f, both) ?? '']} with ${first}` : `${own(firstName(both))} ${is}`)
    if (riddle) { wed.push(they); continue } // that says it by itself, so they come first, like a husband or a wife
    const last = here.findLast((k) => k.person.parents.some((q) => q.id === w.id))?.person
    if (last) beside.set(last, [...(beside.get(last) ?? []), they]); else other.push(they)
  }
  // Somebody who's there because of a child stands right after the children they had.
  down.push(...wed, ...here.flatMap((k) => [k, ...(beside.get(k.person) ?? [])]), ...other, ...rest)
  return [up, down].map((g) => g.filter((r) => !line || 'more' in r || r.person !== next)).filter((g) => g.length)
}
