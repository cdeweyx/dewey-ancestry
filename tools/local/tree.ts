import { curly } from '../../app/src/data/marks.ts'
import { buildFamily } from '../../app/src/data/family.ts'
import type { Person, Spot } from '../../app/src/data/types.ts'
import { readGedcom } from './gedcom.ts'
import { check, InputError } from './errors.ts'

export const maxBytes = 2 * 1024 * 1024
export interface Row {
  id: string
  name: string
  parents: string[]
  born?: number
  died?: number
  bornPlace?: string
  diedPlace?: string
  living?: boolean
}
export interface Tree {
  madeUp: boolean
  rows: Map<string, Row>
  children: Map<string, string[]>
  pairs: [string, string][]
  omissions: Set<string>
}

function json(text: string) {
  let data: unknown
  try { data = JSON.parse(text) } catch { throw new InputError('Check the JSON syntax in your copy.') }
  // JSON.parse silently keeps the last occurrence. Scan valid JSON tokens, including escaped keys.
  const stack: Set<string>[] = []
  for (const [token, key] of text.matchAll(/("(?:[^"\\]|\\.)*")\s*:?|[{}]/g)) {
    if (token === '{') stack.push(new Set())
    else if (token === '}') stack.pop()
    else if (token.endsWith(':')) {
      const field = JSON.parse(key)
      check(!stack.at(-1)!.has(field), 'A JSON field appears twice.')
      stack.at(-1)!.add(field)
    }
  }
  check(data && typeof data === 'object' && 'people' in data && (Object.keys(data).length === 1 || (Object.keys(data).length === 2 && 'madeUp' in data && data.madeUp === true)), 'Use one object with a people array.')
  return { people: data.people, madeUp: 'madeUp' in data, pairs: [], omissions: new Set<string>() }
}

const id = (s: unknown) => typeof s === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(s)
const label = (s: unknown) => typeof s === 'string' && s.trim() && s.length <= 200 && !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(s)
const fields = new Set(['id', 'name', 'parents', 'born', 'died', 'bornPlace', 'diedPlace', 'living'])

export function readTree(bytes: Uint8Array, kind: 'json' | 'ged'): Tree {
  check(bytes.length <= maxBytes, 'Choose a file up to 2 MiB.')
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { throw new InputError('Export a UTF-8 copy.') }
  const { people, pairs, omissions, madeUp } = kind === 'ged' ? readGedcom(text) : json(text)
  check(Array.isArray(people) && people.length && people.length <= 2000, 'Include 1 to 2,000 people.')
  const rows = new Map<string, Row>(), children = new Map<string, string[]>()
  for (const [i, p] of people.entries()) {
    const where = 'Check person ' + (i + 1) + '. '
    check(p && typeof p === 'object' && Object.keys(p).every(k => fields.has(k)), where + 'Remove unsupported fields from a copy.')
    check(id(p.id) && !rows.has(p.id), where + 'Each person needs a unique ID.')
    check(label(p.name), where + 'Include one name or alias.')
    const parents = 'parents' in p ? p.parents : []
    check(Array.isArray(parents) && parents.length <= 2 && parents.every(id) && new Set(parents).size === parents.length, where + 'Use up to two different parent IDs.')
    for (const k of ['born', 'died']) {
      if (k in p) check(Number.isInteger(p[k]) && p[k] >= 1000 && p[k] <= new Date().getFullYear(), where + 'Use a four-digit year through this year.')
      if (k + 'Place' in p) check(label(p[k + 'Place']), where + 'Use plain text for places.')
    }
    check(!('living' in p) || typeof p.living === 'boolean', where + 'Use true or false for living, or leave it out.')
    check(!(p.born > p.died) && !(p.living && (p.died || p.diedPlace)), where + 'The dates or living status conflict.')
    rows.set(p.id, { ...p, name: curly(p.name.normalize('NFC').trim().replace(/\s+/gu, ' ')), parents })
    children.set(p.id, [])
  }
  // Count paths as well as people. A repeated ancestor occupies a slot on each path.
  const sizes = new Map<string, { depth: number; paths: number }>(), visiting = new Set<string>()
  function visit(key: string): { depth: number; paths: number } {
    const done = sizes.get(key)
    if (done) return done
    const p = rows.get(key)
    check(p, 'A parent ID is missing from the file.')
    check(!visiting.has(key), 'A parent link leads back to the same person.')
    check(visiting.size < 64, 'Use a branch of up to 64 generations.')
    visiting.add(key)
    let depth = 1, paths = 1
    for (const parent of p.parents) {
      const above = visit(parent)
      depth = Math.max(depth, 1 + above.depth)
      paths += above.paths
      children.get(parent)!.push(key)
      const born = rows.get(parent)!.born
      check(!born || !p.born || born <= p.born, 'A parent was born after their child.')
    }
    check(depth <= 64 && paths <= 4096, 'Choose a smaller branch. This tree has too many generations or repeated paths.')
    visiting.delete(key)
    sizes.set(key, { depth, paths })
    return { depth, paths }
  }
  for (const key of rows.keys()) visit(key)
  return { rows, children, pairs, omissions, madeUp }
}

export function prepare(tree: Tree, self: string | null, focus: string) {
  const { rows, children, pairs } = tree
  check(rows.has(focus), 'Choose who to start with.')
  const me = self === null ? null : rows.get(self)
  check(self === null || (me && me.living !== false && !me.died && !me.diedPlace), 'Choose yourself or leave yourself out.')
  // The existing viewer calls its layout root "you". Source IDs stay out of URLs.
  const ids = new Map<string, string>(), names = new Set<string>(), repeated = new Set<string>()
  for (const p of rows.values()) {
    ids.set(p.id, p.id === focus ? 'you' : 'p' + ids.size)
    if (names.has(p.name)) repeated.add(p.name)
    names.add(p.name)
  }
  const key = (s: string) => ids.get(s)!
  const levels = new Map([[focus, 0]])
  for (const [id, n] of levels) for (const parent of rows.get(id)!.parents) if (!levels.has(parent)) levels.set(parent, n + 1)
  const when = (year?: number) => year ? { year, text: String(year), about: false } : null
  const all = new Map<string, Person>()
  for (const p of rows.values()) {
    // Reserve the ID suffix. A literal name like "Sam (a)" otherwise collides
    // with the label generated for one of two people both named Sam.
    const full = repeated.has(p.name) || / \([a-zA-Z0-9_-]{1,64}\)$/.test(p.name) ? p.name + ' (' + p.id + ')' : p.name
    const places: Spot[] = []
    for (const kind of ['born', 'died'] as const) {
      const name = kind === 'born' ? p.bornPlace : p.diedPlace
      if (name) places.push({ kind, name: name.trim(), year: p[kind] ?? null, until: null, about: false, lat: null, lon: null, close: null })
    }
    const living = p.id === self || p.living === true
    all.set(p.id, {
      id: key(p.id), local: { self: p.id === self, status: living ? 'Living' : p.died || p.diedPlace || p.living === false ? 'Deceased' : '' },
      living, back: levels.get(p.id) ?? null, relation: '', name: { full, short: full, first: full, last: '', known: true },
      ownName: full, parents: p.parents.map(id => ({ role: 'parent', id: key(id) })), children: children.get(p.id)!.map(key), spouses: [],
      born: when(p.born), died: when(p.died), places, proof: null, story: null, lines: [], pictures: [],
    })
  }
  for (const [a, b] of pairs) {
    all.get(a)!.spouses.push(key(b))
    all.get(b)!.spouses.push(key(a))
  }
  const family = buildFamily({
    format: 1, made: '', madeUp: tree.madeUp, hosted: false, title: tree.madeUp ? 'Made-up Merrows' : 'Local tree',
    people: [...levels.keys()].map(k => all.get(k)!), relatives: [...all.values()].filter(p => p.back === null),
    landings: {}, parts: { flight: null, landing: null },
  })
  family.local = true
  family.shown = [...all.values()]
  return family
}
