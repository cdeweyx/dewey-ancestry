import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
// @ts-expect-error plain scripts
import { PERSON, unknownFields } from '../tools/site/fields.mjs'
// @ts-expect-error plain scripts
import { cleanPerson, listPictures, pack } from '../tools/site/pack.mjs'
// @ts-expect-error plain scripts
import { split } from '../tools/site/split.mjs'
import type { Opening } from '../app/src/data/types.ts'
import { MEANS, meaning } from '../app/src/data/words.ts'

// What a page opens with, and why we aren't sure of it. Everybody here is made up.
const samples = path.resolve(import.meta.dirname, '../samples'), sample = () => JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8'))
const box = mkdtempSync(path.join(os.tmpdir(), 'dewey-openings-')); after(() => rmSync(box, { recursive: true, force: true }))
const dist = path.join(box, 'dist'); mkdirSync(dist); writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><title>x</title><script type="module" src="./a.js"></script>'); writeFileSync(path.join(dist, 'a.js'), '1')
const build = (family: unknown, out: string) => pack({ family, finds: { items: [] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds: box }, dist, out: path.join(box, out) }).then(() => JSON.parse(readFileSync(path.join(box, out, 'data/site.json'), 'utf8')))
const site = await build(sample(), 'whole'), raw = sample(), opening = (id: string): Opening => site.people.find((p: any) => p.id === id).story, inFile = (id: string) => raw.people.find((p: any) => p.id === id).story
const says = (o: Opening) => meaning(o.label, o.doubt)

test('an opening with a doubt of its own keeps it to the page, and pressing "Probably" says that and nothing else', () => {
  const o = opening('p410'); assert.equal(o.label, 'Probably'); assert.ok(o.doubt!.length > 100); assert.equal(o.doubt, inFile('p410').doubt)
  assert.equal(says(o), o.doubt); assert.equal(split(site).rest.people.p410.story.doubt, o.doubt, 'it’s in the part a page reads')
  assert.ok(!JSON.stringify(split(site).first).includes(o.doubt!), 'and not in the first part, which every visit waits for')
})
test('an opening with no doubt of its own keeps the stock answer', () => {
  const o = opening('p541'); assert.equal(o.label, 'Probably'); assert.ok(!('doubt' in o)); assert.equal(says(o), `Probably. ${MEANS.Probably}`)
})
test('an opening on record says only its record', () => {
  const o = opening('p181'); assert.equal(o.label, 'On record'); assert.ok(!('doubt' in o) && o.source); assert.equal(says(o), '')
})
test('a doubt that couldn’t be shown stops the build: no words, another label, nothing in it, or the label said twice', () => {
  const of = (story: object) => () => cleanPerson({ id: 'p1', story: { text: 'Kept a store.', label: 'Probably', source: 'x', doubt: 'Two people had that name.', ...story } })
  assert.equal(of({})().story.doubt, 'Two people had that name.'); assert.ok(!('doubt' in of({ doubt: null })().story))
  for (const bad of [{ text: '' }, { label: 'On record' }, { label: 'Family story' }, { doubt: '' }, { doubt: ['Two people had that name.'] }, { doubt: 'Probably. Two people had that name.' }]) assert.throws(of(bad), /The opening for p1 has a doubt that can't be shown/, JSON.stringify(bad))
})
test('a field the site doesn’t know stops the build, says where it is, and leaves the last build alone', async () => {
  assert.deepEqual(unknownFields(sample()), [])
  const family = sample(), some = family.people.filter((p: any) => p.places?.length), at = (id: string) => family.people.find((p: any) => p.id === id)
  at('p1').lines[0].doubt = 'x'; at('p410').story.hunch = 'x'; at('p541').nickname = null; some[0].places[0].note = 'x'; some[1].places[0].note = 'x'; family.relatives[0].born.guess = 'x'; family.extra = []
  assert.deepEqual(unknownFields(family).sort(), ['born.guess, on p9001', 'extra, at the top of the file', 'lines.doubt, on p1', 'nickname, on p541', `places.note, on 2 people (${some[0].id} first)`, 'story.hunch, on p410'])
  const was = readFileSync(path.join(box, 'whole/data/site.json'), 'utf8')
  await assert.rejects(build(family, 'whole'), /nothing was replaced\. The family file has fields the site doesn't show[\s\S]*story\.hunch, on p410/)
  assert.equal(readFileSync(path.join(box, 'whole/data/site.json'), 'utf8'), was); assert.ok(!existsSync(path.join(box, 'whole.next')))
})
test('every field listed as shown does reach the site, so the list can’t say so about one that’s dropped', async () => {
  const when = () => ({ year: 1900, about: true, text: 'about 1900', label: 'Probably', source: 'A' })
  const pic = (file: string) => ({ kind: 'Record', file, caption: 'C', why: 'W', label: 'Probably', year: 1900, about: true, source: file, sure: file, where: 'hosted too', hosting: 'wait' })
  const full = () => ({
    id: 'p1', living: false, back: 2, relation: 'Aunt', spouses: ['p2'], spouseSays: { p2: 'First wife' }, children: ['p3'], born: when(), died: when(),
    name: { full: 'Ada May Merrow', short: 'Ada Merrow', first: 'Ada', last: 'Merrow', known: false }, own_name: { full: 'Ada May Merrow', short: 'Ada Merrow' },
    parents: [{ role: 'father', id: 'p4', why: 'W', label: 'Probably', record: 'R', held: 'An archive', says: 'S' }], places: [{ kind: 'home', year: 1900, until: 1910, about: true, name: 'Ohio', lat: 1, lon: 2, close: 'town', label: 'Probably' }],
    proof: { level: 'solid', weakest: 'W' }, story: { text: 'T', label: 'Probably', source: 'S', doubt: 'D.' }, lines: [{ text: 'T', label: 'Probably', source: 'S', year: 1900 }],
    photo: { ...pic('a.jpg'), full: 'b.jpg', together: 'c.jpg', more: [pic('d.jpg')] }, pages: [{ file: 'e.jpg', free: true, what: 'X', shows: 'Y', label: 'Probably', from: 'Z', year: 1900, zoom: [0, 0, 1, 1], reads: 'R', where: 'hosted too', hosting: 'wait' }],
  })
  const shown = async (p: any) => { try { return JSON.stringify([cleanPerson(p), await listPictures([p], null, { photos: '/x', finds: '/x' })]) } catch (e) { return `stopped: ${(e as Error).message}` } }
  const walk = (known: any, at: string[] = []): string[][] => Object.entries(known).flatMap(([k, v]) => (v === true ? [[...at, k]] : v && typeof v === 'object' ? walk(v, [...at, k]) : []))
  const inside = (p: any, at: string[]) => at.reduce((x, k) => (Array.isArray(x) ? x[0][k] : x[k]), p), one = (x: any) => (Array.isArray(x) ? x[0] : x), fields = walk(PERSON)
  assert.ok(fields.length > 70); assert.ok(!(await shown(full())).startsWith('stopped'), await shown(full()))
  for (const at of fields) {
    const has = full(), gone = full(), k = at.at(-1)!, of = (p: any) => one(inside(p, at.slice(0, -1)))
    assert.ok(k in of(has), `${at.join('.')} is on the list, and this test has no example of it`)
    if (k === 'where') for (const p of [has, gone]) delete of(p).hosting // a hold beside it would hide the difference
    delete of(gone)[k]; assert.notEqual(await shown(has), await shown(gone), `${at.join('.')} is listed as shown, and leaving it out changes nothing`)
  }
})
