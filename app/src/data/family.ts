import type { Person, Site, Spot } from './types.ts'

export interface Step { person: Person; role: 'father' | 'mother' | 'parent' | null }

export interface Family {
  site: Site
  people: Person[]
  /** relatives who aren't on the line, like an aunt or a cousin */
  beside: Person[]
  /** everyone but You, apart from living people the family file doesn't name */
  shown: Person[]
  get(id: string | null | undefined): Person | undefined
  children(id: string): Person[]
  /** From You up to this person, closest first. Prefers a line with a source at every step. */
  line(id: string): Step[]
  relation(p: Person): string
  first: number
  last: number
}

const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

/** "Your 2nd great-grandmother", for a file that doesn't say. A parent without a role stays "grandparent". */
export function relationWord(back: number, role: 'father' | 'mother' | 'parent' | null): string {
  if (back <= 0) return 'You'
  const base = role === 'father' ? 'father' : role === 'mother' ? 'mother' : 'parent'
  if (back === 1) return `Your ${base}`
  const greats = back - 2
  return greats === 0 ? `Your grand${base}` : greats === 1 ? `Your great-grand${base}` : `Your ${nth(greats)} great-grand${base}`
}

export function buildFamily(site: Site): Family {
  const all = [...site.people, ...(site.relatives ?? [])]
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
  const years = site.people.filter((p) => !p.living).flatMap((p) => (p.born ? [p.born.year] : []))
  return {
    site,
    people: site.people,
    beside: site.relatives ?? [],
    shown,
    get: (id) => (id ? byId.get(id) : undefined),
    children: (id) => kids.get(id) ?? [],
    line,
    relation: (p) => {
      if (p.relation && p.id !== 'you') return /^(Married|A )/.test(p.relation) ? p.relation.replace(/, in the tree$/, '') : `Your ${p.relation.charAt(0).toLowerCase()}${p.relation.slice(1)}`
      const steps = line(p.id)
      return steps.length ? relationWord(steps.length - 1, steps[steps.length - 1].role) : 'In your family'
    },
    first: years.length ? Math.min(...years) : 1500,
    last: years.length ? Math.max(...years) : 1950,
  }
}

export const isSolid = (p: Person) => p.living || p.back === null || p.proof?.level === 'solid'

/** "1891 to 1972", "Born about 1650", "Died 1702", or "Dates not known". Never guesses the missing half. */
export function lifespan(p: Person): string {
  if (p.living) return p.born ? `Born ${p.born.text}` : 'Living'
  const b = p.born?.text
  const d = p.died?.text
  if (b && d) return `${cap(b)} to ${d}`
  if (b) return `Born ${b}`
  if (d) return `Died ${d}`
  return 'Dates not known'
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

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

/** "Born in Reston, Virginia" or "Lived near Centralia, Oklahoma". The verb is always there, so a home never reads as a birthplace. */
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
/** From how the family file speaks of them: as somebody's father or mother, or as an uncle, a sister. Null when it never says. */
export function manOrWoman(f: Pick<Family, 'site'>, p: Person): 'man' | 'woman' | null {
  const { mothers, fathers } = parentsIn(f.site), r = p.relation.split(/, | of /)[0]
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
    out.set(s.name.last, saysMarried(p, s) || saysMarried(s, p) || /^Married/.test(p.relation) || /^Married/.test(s.relation) ? `married ${s.name.last}` : `with ${callThem(s)}`)
  }
  for (const k of f.children(p.id)) if (k.id !== 'you' && k.name.last && k.name.last !== p.name.last && !out.has(k.name.last)) out.set(k.name.last, `mother of ${callThem(k)}`)
  return [...out].map(([last, say]) => ({ last, say }))
}
/** Whose child somebody is, to tell apart two people with one name: "Son of Thomas and Ada Merrow". */
export function childOf(f: Family, p: Person): string {
  const known = p.parents.map((q) => (q.id ? f.get(q.id) : undefined)).filter((q): q is Person => !!q?.name.known)
  if (!known.length) return ''
  const who = known.length > 1 && known[0].name.last && known[0].name.last === known[1].name.last ? `${known[0].name.first} and ${known[1].name.short}` : known.map((q) => q.name.short).join(' and ')
  const is = manOrWoman(f, p)
  return `${is === 'man' ? 'Son' : is === 'woman' ? 'Daughter' : 'Child'} of ${who}`
}
/** The tree pairs some couples only because they had a child. "Married" needs a line that says so. */
export const saysMarried = (a: Person, b: Person) => (/^Married to\b/.test(a.relation) && !!b.name.last && a.relation.includes(b.name.last)) || [...a.lines, ...(a.story ? [a.story] : [])].some((l) => /\bmarried\b/i.test(l.text) && [b.name.first, b.name.last].some((n) => n && l.text.includes(n)))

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

/** What to call somebody in a sentence, where You are "You". With no name to use, it's the relation. */
export const callThem = (p: Person) => (p.id === 'you' ? 'You' : p.name.known ? p.name.short : cap(p.relation) || 'Somebody')
/** "2nd great-grandmother": the relation on its own, for a list where everybody is yours. */
export const kinWord = (f: Pick<Family, 'relation'>, p: Person) => { const r = f.relation(p).replace(/^Your /, ''); return cap(r) }
/** What to print where a name goes. When nobody knows the name, it's the relation: "Grandfather". */
export const nameFor = (f: Pick<Family, 'relation'>, p: Person) => (p.id === 'you' ? p.ownName ?? 'You' : p.name.known ? p.name.short : kinWord(f, p))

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
    if (near < Infinity) return near + 0.2 + (up - 1) * 0.4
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

/** Some of the family around one person, and what they are to them. Nobody stands for somebody we know was there and can't name. */
export interface Kind { say: string; who: { person: Person | null; name: string }[] }
const ORDER = ['father', 'mother', 'parent']
export function around(f: Family, p: Person): Kind[] {
  const here = (x: Person) => ({ person: x, name: nameFor(f, x) }), out: Kind[] = []
  // Nobody known on either side is one line, not two empty ones.
  if (p.parents.some((q) => f.get(q.id))) for (const q of [...p.parents].sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role))) {
    const who = f.get(q.id)
    if (!who && p.living) continue // somebody living knows their own parents, so we don't show a gap
    out.push({ say: cap(q.role), who: [who ? here(who) : { person: null, name: p.back === null ? 'We don’t know' : cap(relationWord(p.back + 1, q.role).replace('Your ', '')) }] })
  } else if (f.people.includes(p) && p.parents.length && !p.living) out.push({ say: 'Parents', who: [{ person: null, name: 'We don’t know' }] })
  const sibs = siblings(f, p), kids = byBirth(f.children(p.id))
  if (sibs.length) out.push({ say: sibs.length > 1 ? 'Brothers and sisters' : { man: 'Brother', woman: 'Sister', '': 'Brother or sister' }[manOrWoman(f, sibs[0]) ?? ''], who: sibs.map(here) })
  // The tree pairs some couples only because they had a child, so nobody is a husband or a wife until a record or the family says so.
  for (const w of p.spouses.flatMap((id) => f.get(id) ?? [])) out.push({ say: !saysMarried(p, w) && !saysMarried(w, p) ? 'With' : { man: 'Husband', woman: 'Wife', '': 'Married' }[manOrWoman(f, w) ?? ''], who: [here(w)] })
  if (kids.length) out.push({ say: kids.length > 1 ? 'Children' : 'Child', who: kids.map(here) })
  return out
}
