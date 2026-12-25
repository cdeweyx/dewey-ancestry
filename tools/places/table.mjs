// Prints the Places view's own count from the real family file: districts, people and years. No names. Its output stays out of git.
//   node tools/places/table.mjs           districts
//   node tools/places/table.mjs --parts   and what's inside each
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { buildFamily } from '../../app/src/data/family.ts'
import { countPlaces, leaders, NO_ATLAS } from '../../app/src/views/places/count.ts'
import { DATA } from '../site/data-folder.mjs'
import { cleanPerson } from '../site/pack.mjs'

const read = (f) => JSON.parse(readFileSync(path.join(DATA, f), 'utf8'))
const raw = read('family/family.json'), at = 'parts/views/places/atlas.json'
const atlas = existsSync(path.join(DATA, at)) ? read(at) : NO_ATLAS
const fit = (p) => ({ ...cleanPerson(p), pictures: [] })
const f = buildFamily({ format: 1, people: raw.people.map(fit), relatives: (raw.relatives ?? []).map(fit) })
const got = countPlaces(f, atlas), lead = new Set(leaders(got))
const years = (a) => (a.runs ?? [[a.from, a.to]]).map(([x, y]) => (x === null ? 'no year' : x === y ? `${x}` : `${x} to ${y}`)).join(', ') || 'no year'
console.log(`${got.placed} people with a place, ${got.nowhere.length} without. ${got.areas.length} districts, ${got.areas.reduce((n, a) => n + a.parts.length, 0)} spots inside them.`)
const inLead = new Set([...lead].flatMap((a) => a.stays.map((s) => s.person.id)))
console.log(`The ${lead.size} that lead hold ${inLead.size} of them.`)
for (const a of got.areas) {
  console.log(`${lead.has(a) ? '*' : a.wide ? '~' : ' '} ${a.name} (${a.country}) | ${a.stays.length} | ${years(a)} | ${a.parts.length} spots | ${a.stays.filter((s) => s.next).length} went on`)
  if (process.argv.includes('--parts')) for (const p of a.parts) console.log(`      ${p.around ? 'around ' : ''}${p.name} | ${p.stays.length} | ${years(p)}`)
}
const about = (id, ship) => { const p = f.get(id); return [...(p?.lines ?? []), ...(p?.story ? [p.story] : [])].filter((l) => l.text.includes(ship)) }
for (const v of atlas.voyages) {
  const missing = v.people.filter((id) => !about(id, v.ship).length)
  const labels = new Set(v.people.flatMap((id) => about(id, v.ship).map((l) => l.label)))
  console.log(`${v.year} ${v.ship}, ${v.people.length} people, ${v.label}${missing.length ? `, NOT IN THE FILE for ${missing}` : ''}${[...labels].some((l) => l !== v.label) ? `, but the file says ${[...labels]}` : ''}`)
}
