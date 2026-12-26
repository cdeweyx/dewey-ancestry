// Makes samples/family.json: the Merrows, a made-up family in the same format as the real file.
// It carries every hard case on purpose: no photo, no place, no dates, long names, unknown parents, living people.
import { writeFileSync } from 'node:fs'

let seed = 20
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = (a) => a[Math.floor(rnd() * a.length)]

const GIVEN = {
  us: ['Walter', 'Josephine', 'Raymond', 'June', 'Samuel', 'Clara', 'Arthur', 'Rose', 'Otto', 'Lena', 'Frank', 'Mae', 'Elias', 'Ada', 'William', 'Nell', 'John', 'Karl', 'Anna', 'Daniel', 'Ida', 'Amos', 'Ruth', 'Joseph', 'Thomas', 'Keziah', 'Jonas', 'Tabitha'],
  en: ['Hugh', 'Agnes', 'Giles', 'Joan', 'Ralph', 'Cicely', 'Edmund', 'Alice', 'Roger', 'Margery', 'Simon', 'Isabel'],
  gr: ['Nikos', 'Eleni', 'Petros', 'Kalliópi', 'Stavros', 'Despina', 'Yannis', 'Zoë', 'Manolis', 'Fotiní', 'Spyros', 'Anthí'],
}
const LAST = {
  us: ['Merrow', 'Hale', 'Voss', 'Abbott', 'Reed', 'Keller', 'Brandt', 'Lowell', 'Pruitt', 'Carter', 'Weiss', 'Lockwood', 'Dale', 'Quinn', 'Fenn'],
  en: ['Merrow', 'Pell', 'Garrow', 'Ashdown', 'Thorley', 'Whitcombe', 'Sedge'],
  gr: ['Merakis', 'Papastathópoulos', 'Kontós', 'Vlachogiánnis tou Vounoú', 'Raptis', 'Tsakáli'],
}
const PLACE = {
  us: [['Massillon, Ohio', 40.7967, -81.5215, 'town'], ['Stark County, Ohio', 40.81, -81.37, 'county'], ['Lancaster, Pennsylvania', 40.0379, -76.3055, 'town'], ['Ohio', 40.29, -82.79, 'region'], ['Northampton, Massachusetts', 42.3251, -72.6412, 'town'], ['Portland, Maine', 43.6591, -70.2568, 'town'], ['Richmond, Virginia', 37.5407, -77.436, 'town'], ['Galveston, Texas', 29.3013, -94.7977, 'town']],
  en: [['Maidstone, Kent, England', 51.2704, 0.5227, 'town'], ['Ludlow, Shropshire, England', 52.3676, -2.718, 'town'], ['Suffolk, England', 52.18, 1.0, 'county'], ['England', null, null, null]],
  gr: [['Nafplio, Greece', 37.5673, 22.8016, 'town'], ['Corfu, Ionian Islands, Greece', 39.6243, 19.9217, 'near'], ['Crete, Greece', 35.24, 24.81, 'region'], ['Greece', null, null, null]],
}
const WHY = { gone: "The tree named someone who can't be right, so we took them off.", none: "We don't know." }

const people = []
let n = 0
const place = (r) => pick(PLACE[r])
function spot(kind, year, r, about = false) {
  const [name, lat, lon, close] = place(r)
  return { kind, year, about, name, lat, lon, close }
}

function person(back, childBorn, role, surname, region, solid) {
  const id = `p${++n}`
  const about = back > 6 && rnd() < 0.4
  const noDates = back > 7 && rnd() < 0.08
  const b = childBorn - 22 - Math.floor(rnd() * 14)
  const from = region === 'us' && b < 1850 && rnd() < 0.3 ? pick(['en', 'gr']) : region === 'us' && b < 1640 ? 'en' : region
  const d = Math.min(b + 28 + Math.floor(rnd() * 55), 2016)
  const first = pick(GIVEN[from])
  const last = role === 'father' && from === region ? surname : pick(LAST[from])
  const known = !(back > 8 && rnd() < 0.05)
  const p = {
    id,
    name: known ? { full: `${first} ${last}`, short: `${first} ${last.split(' ').at(-1)}`, first, last: last.split(' ').at(-1), known } : { full: 'Name not known', short: 'Name not known', first: '', last: '', known },
    living: false, back,
    born: noDates ? null : { year: b, about, text: about ? `about ${b}` : `${b}` },
    died: noDates || rnd() < 0.2 ? null : { year: d, about: false, text: `${d}` },
    places: [], gaps: [], parents: [],
    proof: { level: solid ? 'solid' : 'family story', weakest: solid ? 'Every step has a source. The weakest is one where the source may not name the parent.' : 'Nothing in the tree backs one of the steps.' },
    photo: null, lines: [], pages: [],
  }
  if (rnd() > 0.05 && !noDates) {
    p.places.push(spot('born', b, from, about))
    for (let y = b + 20 + Math.floor(rnd() * 9); y < d && y < 1950 && rnd() < 0.7; y += 10) p.places.push(spot('home', y, region))
    if (p.died) p.places.push(spot('died', d, region))
  }
  people.push(p)
  const sure = solid && rnd() < (back < 4 ? 1 : 0.62)
  for (const r of ['father', 'mother']) {
    const stop = back >= 13 || (back > 3 && rnd() < (r === 'mother' ? 0.36 : 0.27))
    if (stop) p.parents.push({ role: r, id: null, why: rnd() < 0.1 ? WHY.gone : WHY.none })
    else p.parents.push({ role: r, id: person(back + 1, b, r, last, from, sure).id })
  }
  if (!p.places.length) p.gaps.push('places')
  if (!p.born) p.gaps.push('birth year')
  if (!p.died) p.gaps.push('death year')
  if (!p.parents[0].id) p.gaps.push('a father')
  if (!p.parents[1].id) p.gaps.push('a mother')
  return p
}

const you = { id: 'you', name: { full: 'Wren Merrow', short: 'Wren Merrow', first: 'Wren', last: 'Merrow' }, living: true, back: 0, parents: [{ role: 'parent', id: 'living-1' }, { role: 'parent', id: 'living-2' }] }
const l1 = { id: 'living-1', name: null, living: true, back: 1, parents: [] }
const l2 = { id: 'living-2', name: null, living: true, back: 1, parents: [] }
people.push(you, l1, l2)
const walt = person(2, 1945, 'father', 'Merrow', 'us', true)
const jo = person(2, 1948, 'mother', 'Hale', 'us', true)
const ray = person(2, 1946, 'father', 'Voss', 'us', true)
l1.parents = [{ role: 'parent', id: walt.id }, { role: 'parent', id: jo.id }]
l2.parents = [{ role: 'parent', id: ray.id }, { role: 'parent', id: null, why: 'Not in the tree.' }]

// the hand-made cases
const name = (p, full, short) => { const w = short.split(' '); p.name = { full, short, first: w[0], last: w.at(-1), known: true } }
name(walt, 'Walter Merrow', 'Walter Merrow')
name(jo, 'Josephine Hale', 'Josephine Hale')
name(ray, 'Raymond Voss', 'Raymond Voss')
Object.assign(walt, {
  born: { year: 1919, about: false, text: '1919' }, died: { year: 1998, about: false, text: '1998' },
  photo: { file: 'walter.svg', year: 1958, about: true, sure: 'fairly sure', why: 'A drawing made for this sample. Nobody real is in it.' },
  places: [
    { kind: 'born', year: 1919, about: false, name: 'Massillon, Ohio', lat: 40.7967, lon: -81.5215, close: 'town' },
    { kind: 'home', year: 1940, about: false, name: 'Massillon, Ohio', lat: 40.7967, lon: -81.5215, close: 'town' },
    { kind: 'home', year: 1950, about: false, name: 'Stark County, Ohio', lat: 40.81, lon: -81.37, close: 'county' },
    { kind: 'died', year: 1998, about: false, name: 'Massillon, Ohio', lat: 40.7967, lon: -81.5215, close: 'town' },
  ],
  story: { text: 'Walter joined up eleven days after a brother did, and came home to the same street.', label: 'Family story', source: 'Told at a kitchen table' },
  lines: [
    { year: 1942, text: 'Enlisted at Akron.', label: 'On record', source: 'Enlistment card' },
    { year: 1950, text: 'Lived on Tremont Street with Josephine.', label: 'On record', source: '1950 census' },
    { year: null, text: 'Lost a bet with a brother and paid it off for thirty years.', label: 'Family story', source: 'Told by a grandchild, not checked', unsure: 'Two grandchildren tell it, and neither one heard it from Walter.' },
  ],
  pages: [{ file: 'page.svg', what: 'A made-up census page, 1950', shows: 'Lists Walter, age 31, on Tremont Street.', from: 'Drawn for this sample', free: true }],
})
// Three written openings. A label is only for the research, and the site shows a "?" where there's an `unsure`.
const opens = (id, text, label, source, unsure) => { people.find((p) => p.id === id).story = { text, label, source, ...(unsure ? { unsure } : {}) } }
opens('p410', 'Otto kept a hardware store in Richmond, with a bell on the door that three towns knew.', 'Probably', '1920 census', 'The census and the store\'s own accounts each have an Otto Voss of the right age, and neither one says where that Otto was born.')
opens('p541', 'Mae taught school in Lancaster for two winters.', 'Probably', 'A school register, 1911')
opens('p181', 'Keziah was one of eleven children, and the only one who left Maine.', 'On record', 'A family Bible')
// The other places a "?" can stand: both of somebody's years, a place, and the step from a parent to a child.
const by = (id) => people.find((p) => p.id === id), anthi = by('p4')
anthi.born.unsure = 'Two lists give two ages, seven years apart.'
anthi.died.unsure = 'The stone has a year, and the town book has another.'
anthi.places[1].unsure = 'The list says Portland, and there are two of them.'
by('p3').parents[0].unsure = 'The 1870 census has them under one roof, and doesn\'t say Anthí is Joseph\'s parent.'
const deep = people.filter((p) => !p.living && p.back > 5)
if (deep[0]) name(deep[0], 'Captain Bartholomew Ingebrigtsen Halvorsen Øvre Steinsdalen-Whitcombe', 'Bartholomew Steinsdalen-Whitcombe')
people.sort((a, b) => a.back - b.back || Number(b.living) - Number(a.living))

for (const p of people) { p.relation ??= ''; p.spouses ??= []; p.children ??= [] }
const aunt = { ...structuredClone(ray), id: 'p9001', living: true, back: null, relation: 'Aunt', name: { full: 'Dora Merrow', short: 'Dora Merrow', first: 'Dora', last: 'Merrow', known: true }, born: { year: 1951, about: false, text: '1951' }, died: null, places: [], proof: null, parents: [{ role: 'father', id: walt.id, why: 'The family knows this step first-hand.' }, { role: 'mother', id: jo.id, why: 'The family knows this step first-hand.' }], spouses: [], children: [] }
walt.children = ['living-1', aunt.id]; jo.children = ['living-1', aunt.id]; walt.spouses = [jo.id]; jo.spouses = [walt.id]
const out = { format: 1, made: '2026-12-24', madeUp: true, note: 'The Merrows are a made-up family.', people, relatives: [aunt] }
writeFileSync(new URL('./family.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
console.log(people.length, 'made-up people, back to step', Math.max(...people.map((p) => p.back)))
