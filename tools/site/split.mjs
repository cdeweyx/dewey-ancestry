// The family file in two parts. The first has who everybody is: names, dates, places, who belongs to whom, and one small face. It's
// all the map and its first screen use, so a slow phone gets there soon. The rest is what a page says and shows, and comes right after.
const line = ({ role, id, label }) => ({ role, id, ...(label ? { label } : {}) })
const when = (w) => w && { year: w.year, about: w.about, text: w.text, ...(w.label ? { label: w.label } : {}) }
/** Only the round face, and only its own files. It stands in for the picture until the picture is here. */
const face = (x) => ({ id: x.id, kind: x.kind, people: x.people, title: '', caption: '', why: '', sure: '', source: '', url: null, year: null, about: false, width: x.width, height: x.height, sizes: x.face.slice(-1), zoom: null, reads: '', face: x.face, label: x.label, missing: '', ...(x.max ? { max: x.max } : {}) })

const small = (p) => ({ ...p, parents: p.parents.map(line), born: when(p.born), died: when(p.died), proof: p.proof && { level: p.proof.level, weakest: '' }, story: null, lines: [], pictures: p.pictures.filter((x) => x.face && x.wall !== false).slice(0, 1).map(face), ...(p.sections ? { sections: [] } : {}) })
const GROUPS = ['people', 'relatives']

export function split(site) {
  const first = { ...site, show: [], ...(site.chapters ? { chapters: [] } : {}) }, rest = { show: site.show, ...(site.chapters ? { chapters: site.chapters } : {}), people: {} }
  for (const g of GROUPS) first[g] = (site[g] ?? []).map((p) => {
    const s = small(p), more = Object.fromEntries(Object.entries(p).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(s[k])))
    if (Object.keys(more).length) rest.people[p.id] = more
    return s
  })
  return { first, rest }
}
