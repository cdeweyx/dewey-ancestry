// The family file in two parts. The first has who everybody is: names, dates, places, who belongs to whom, and one small face. It's
// all the map and its first screen use, so a slow phone gets there soon. The rest is what a page says and shows, and comes right after.
const line = ({ role, id }) => ({ role, id })
const when = (w) => w && { year: w.year, about: w.about, text: w.text }
/** Only the round face, and only its own files. It stands in for the picture until the picture is here. */
const face = (x) => ({ id: x.id, kind: x.kind, people: x.people, title: '', caption: '', why: '', source: '', url: null, year: null, about: false, width: x.width, height: x.height, sizes: x.face.slice(-1), zoom: null, reads: '', face: x.face, ...(x.artifacts === false ? { artifacts: false } : {}), ...(x.max ? { max: x.max } : {}) })

const small = (p) => ({ ...p, parents: p.parents.map(line), born: when(p.born), died: when(p.died), places: p.places.map(({ unsure, ...x }) => x), proof: p.proof && { level: p.proof.level }, story: null, lines: [], pictures: p.pictures.filter((x) => x.face && x.wall !== false).slice(0, 1).map(face), ...(p.sections ? { sections: [] } : {}) })
const GROUPS = ['people', 'relatives']

export function split(site, desktopSuggestions) {
  const first = { ...site, ...(site.chapters ? { chapters: [] } : {}) }, rest = { ...(site.chapters ? { chapters: site.chapters } : {}), people: {} }
  for (const g of GROUPS) first[g] = (site[g] ?? []).map((p) => {
    const s = small(p), more = Object.fromEntries(Object.entries(p).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(s[k])))
    if (Object.keys(more).length) rest.people[p.id] = more
    return s
  })
  // Only references go in the first download. A stale choice stops the build.
  if (desktopSuggestions !== undefined) {
    const ids = desktopSuggestions
    if (!Array.isArray(ids) || ids.length !== 10 || new Set(ids).size !== ids.length) throw new Error('Invalid desktop suggestions')
    const people = new Map([...first.people, ...first.relatives].map((p) => [p.id, p]))
    for (const id of ids) {
      const p = people.get(id), pic = p?.pictures[0]
      if (typeof id !== 'string' || !id || id === 'you' || !p?.name.known || pic?.kind !== 'Photo' || !pic.face.length || pic.people.length !== 1 || pic.people[0] !== id) throw new Error('Desktop suggestion needs an individual portrait')
    }
    first.desktopSuggestions = ids
  }
  return { first, rest }
}
