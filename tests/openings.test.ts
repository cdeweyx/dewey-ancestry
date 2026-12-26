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
import type { Line } from '../app/src/data/types.ts'

// What a page opens with, and why we aren't sure of it. Everybody here is made up.
const samples = path.resolve(import.meta.dirname, '../samples'), sample = () => JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8'))
const box = mkdtempSync(path.join(os.tmpdir(), 'dewey-openings-')); after(() => rmSync(box, { recursive: true, force: true }))
const dist = path.join(box, 'dist'); mkdirSync(dist); writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><title>x</title><script type="module" src="./a.js"></script>'); writeFileSync(path.join(dist, 'a.js'), '1')
const build = (family: unknown, out: string) => pack({ family, finds: { items: [] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds: box }, dist, out: path.join(box, out) }).then(() => JSON.parse(readFileSync(path.join(box, out, 'data/site.json'), 'utf8')))
const site = await build(sample(), 'whole'), raw = sample(), opening = (id: string): Line => site.people.find((p: any) => p.id === id).story, inFile = (id: string) => raw.people.find((p: any) => p.id === id).story

test('why we aren’t sure of an opening is for the page, and not in the first part, which every visit waits for', () => {
  const o = opening('p410'); assert.ok(o.unsure!.length > 100); assert.equal(o.unsure, inFile('p410').unsure); assert.equal(split(site).rest.people.p410.story.unsure, o.unsure)
  assert.doesNotMatch(JSON.stringify(split(site).first), /"unsure"|"label"/)
  for (const id of ['p541', 'p181']) assert.deepEqual(Object.keys(opening(id)).sort(), ['source', 'text', 'year'], 'an opening with no note has nothing about it, whatever its label')
})
test('a field the site doesn’t know stops the build, says where it is, and leaves the last build alone', async () => {
  assert.deepEqual(unknownFields(sample()), [])
  const family = sample(), some = family.people.filter((p: any) => p.places?.length), at = (id: string) => family.people.find((p: any) => p.id === id)
  at('p1').lines[0].guess = 'x'; at('p410').story.hunch = 'x'; at('p541').nickname = null; some[0].places[0].note = 'x'; some[1].places[0].note = 'x'; family.relatives[0].born.guess = 'x'; family.extra = []
  assert.deepEqual(unknownFields(family).sort(), ['born.guess, on p9001', 'extra, at the top of the file', 'lines.guess, on p1', 'nickname, on p541', `places.note, on 2 people (${some[0].id} first)`, 'story.hunch, on p410'])
  const was = readFileSync(path.join(box, 'whole/data/site.json'), 'utf8')
  await assert.rejects(build(family, 'whole'), /nothing was replaced\. The family file has fields the site doesn't show[\s\S]*story\.hunch, on p410/)
  assert.equal(readFileSync(path.join(box, 'whole/data/site.json'), 'utf8'), was); assert.ok(!existsSync(path.join(box, 'whole.next')))
})
test('every field listed as shown does reach the site, so the list can’t say so about one that’s dropped', async () => {
  const when = () => ({ year: 1900, about: true, text: 'about 1900', label: 'Probably', source: 'A', unsure: 'U.' })
  const pic = (file: string) => ({ kind: 'Record', file, caption: 'C', why: 'W', label: 'Probably', year: 1900, about: true, source: file, sure: file, unsure: 'U.', where: 'hosted too', hosting: 'wait' })
  const full = () => ({
    id: 'p1', living: false, back: 2, relation: 'Aunt', spouses: ['p2'], spouseSays: { p2: 'First wife' }, children: ['p3'], born: when(), died: when(),
    name: { full: 'Ada May Merrow', short: 'Ada Merrow', first: 'Ada', last: 'Merrow', known: false }, own_name: { full: 'Ada May Merrow', short: 'Ada Merrow' },
    parents: [{ role: 'father', id: 'p4', why: 'W', label: 'Probably', record: 'R', held: 'An archive', says: 'S', unsure: 'U.' }], places: [{ kind: 'home', year: 1900, until: 1910, about: true, name: 'Ohio', lat: 1, lon: 2, close: 'town', label: 'Probably', unsure: 'U.' }],
    proof: { level: 'solid', weakest: 'W' }, enslaved: [{ name: 'Silas', says: 'enslaved Silas' }], spelled: ['Ada Merow'], story: { text: 'T', label: 'Probably', source: 'S', unsure: 'U.' }, lines: [{ text: 'T', label: 'Probably', source: 'S', year: 1900, unsure: 'U.' }],
    photo: { ...pic('a.jpg'), full: 'b.jpg', together: 'c.jpg', more: [pic('d.jpg')] }, pages: [{ file: 'e.jpg', free: true, what: 'X', shows: 'Y', label: 'Probably', unsure: 'U.', from: 'Z', year: 1900, zoom: [0, 0, 1, 1], reads: 'R', where: 'hosted too', hosting: 'wait' }],
  })
  const shown = async (p: any) => { try { return JSON.stringify([cleanPerson(p), await listPictures([p], null, { photos: '/x', finds: '/x' })]) } catch (e) { return `stopped: ${(e as Error).message}` } }
  const walk = (known: any, at: string[] = []): string[][] => Object.entries(known).flatMap(([k, v]) => (v === true ? [[...at, k]] : v && typeof v === 'object' ? walk(v, [...at, k]) : []))
  const inside = (p: any, at: string[]) => at.reduce((x, k) => (Array.isArray(x) ? x[0][k] : x[k]), p), one = (x: any) => (Array.isArray(x) ? x[0] : x), fields = walk(PERSON)
  assert.ok(fields.length > 65); assert.ok(!(await shown(full())).startsWith('stopped'), await shown(full()))
  for (const at of fields) {
    const has = full(), gone = full(), k = at.at(-1)!, of = (p: any) => one(inside(p, at.slice(0, -1)))
    assert.ok(k in of(has), `${at.join('.')} is on the list, and this test has no example of it`)
    if (k === 'where') for (const p of [has, gone]) delete of(p).hosting // a hold beside it would hide the difference
    delete of(gone)[k]; assert.notEqual(await shown(has), await shown(gone), `${at.join('.')} is listed as shown, and leaving it out changes nothing`)
  }
})
