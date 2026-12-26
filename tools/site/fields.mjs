// Every field the family file may have. The build stops on one that isn't here, so nobody's words can be left off the site without anyone knowing.
// `true` is a field the site uses. A sentence is why it stays off on purpose. To add a field: make `cleanPerson` in pack.mjs keep it and the page show it, then list it here.
const when = { year: true, about: true, text: true, label: true, source: true }
const picture = { kind: true, file: true, caption: true, why: true, label: true, year: true, about: true, source: true, sure: true, where: true, hosting: true }
export const PERSON = {
  id: true, living: true, back: true, relation: true, spouses: true, spouseSays: true, children: true, born: when, died: when,
  name: { full: true, short: true, first: true, last: true, known: true },
  own_name: { full: true, short: true, first: 'The whole name has it', last: 'The whole name has it', known: 'Always so' },
  parents: { role: true, id: true, why: true, label: true, record: true, held: true, says: true },
  places: { kind: true, year: true, until: true, about: true, name: true, lat: true, lon: true, close: true, label: true },
  proof: { level: true, weakest: true },
  story: { text: true, label: true, source: true, doubt: true },
  lines: { text: true, label: true, source: true, year: true },
  photo: { ...picture, full: true, together: true, more: { ...picture, full: 'The finds list has the whole picture' }, rights: 'For whoever decides where a picture can go', find: 'The finds list has that picture itself', maxWidth: 'The finds list says how wide it can be' },
  pages: { file: true, free: true, what: true, shows: true, label: true, from: true, year: true, zoom: true, reads: true, where: true, hosting: true },
  gaps: 'For the research. The page works out for itself what nobody knows',
}
const FAMILY = { format: true, made: true, madeUp: true, people: PERSON, relatives: PERSON, note: 'About the file', private: 'About the file', fixes: 'What was put right in the file' }

/** Fields in the family file that the site doesn't know, as lines for the build to stop with: "story.hunch, on 3 people (p2 first)". */
export function unknownFields(family) {
  const found = new Map()
  const look = (x, known, at, id) => {
    if (Array.isArray(x)) return x.forEach((v) => look(v, known, at, id))
    if (!x || typeof x !== 'object' || typeof known !== 'object') return
    for (const [k, v] of Object.entries(x)) {
      const here = at ? `${at}.${k}` : k
      if (!Object.hasOwn(known, k)) found.set(here, (found.get(here) ?? new Set()).add(id))
      else if (known[k] === PERSON) for (const p of v ?? []) look(p, PERSON, '', p.id)
      else look(v, known[k], here, id)
    }
  }
  look(family, FAMILY, '', null)
  return [...found].map(([at, ids]) => { const [first] = ids; return first === null ? `${at}, at the top of the file` : `${at}, on ${ids.size === 1 ? first : `${ids.size} people (${first} first)`}` })
}
