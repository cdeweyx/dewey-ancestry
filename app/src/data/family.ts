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
  return { lat: s.lat, lon: s.lon, name: s.name, close: s.close ?? 'region', say: `${did ? did + ' ' : ''}${s.close === 'near' ? 'near' : 'in'} ${s.name}` }
}

/** What to call somebody in a sentence or on a button. */
export const callThem = (p: Person) => (p.id === 'you' ? 'You' : p.name.known ? p.name.short : p.living ? 'Someone living' : 'Name not known')
