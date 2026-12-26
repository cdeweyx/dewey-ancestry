import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error plain scripts
import { filmWrong } from '../tools/site/film.mjs'
// @ts-expect-error plain scripts
import { filmApart } from '../host/check-film.mjs'
// @ts-expect-error plain scripts
import sample from '../samples/film.mjs'
import family from '../samples/family.json' with { type: 'json' }

const all = { find: () => ({}), people: family.people as { id: string }[] }
const wrong = (change: (f: any) => void, o = {}) => { const f = structuredClone(sample); change(f); return filmWrong(f, { ...all, ...o }).join('\n') }
const line = (f: any, at: string, n = 0) => f.shots.find((s: any) => s.at === at).says[n]

test('the made-up film has nothing wrong with it, on this Mac or online', () => { assert.equal(wrong(() => {}), ''); assert.equal(wrong(() => {}, { hosted: true }), '') })
test('a line is short, sure of itself, and has no dash', () => {
  assert.match(wrong((f) => { line(f, 'june').t = 'word '.repeat(23) }), /23 words/)
  assert.match(wrong((f) => { line(f, 'june').t = 'grandmothers '.repeat(12) }), /155 letters/)
  assert.match(wrong((f) => { line(f, 'june').t = 'June probably found it.' }), /isn't sure/)
  assert.match(wrong((f) => { line(f, 'june').t = 'June \u2014 she found it.' }), /dash/)
  assert.match(wrong((f) => { line(f, 'june').t = '' }), /no words/)
})
test('a name opens a page somebody has', () => assert.match(wrong((f) => { line(f, 'june').t = '[June](p99999) found it.' }), /nobody has/))
test('a picture says what it shows, and why it may go online when the finds list does not have it', () => {
  assert.match(wrong((f) => { delete f.pics.june.alt }), /doesn't say what's in it/)
  assert.match(wrong((f) => { delete f.pics.hills.online }, { hosted: true }), /nothing says it may go online/)
  assert.equal(wrong((f) => { delete f.pics.hills.online }), '')
  assert.match(wrong(() => {}, { hosted: true, find: (id: string) => (id === 'merrow-june' ? null : {}) }), /isn't going online/)
})
test('a picture that may only be shown whole is never cut', () => assert.match(wrong((f) => { f.pics.june.crop = [0, 0, .5, .5] }, { find: () => ({ whole: true }) }), /only be shown whole/))
test('a mark or a look stays inside its page', () => { assert.match(wrong((f) => { line(f, 'the-list').mark = [[.9, .5, .3, .1]] }), /outside its picture/); assert.match(wrong((f) => { line(f, 'the-list').look = [0, .9, 1, .2] }), /outside its picture/) })
test('the map has a picture of it for a phone, and lines it knows', () => { assert.match(wrong((f) => { delete f.pics['near-small'] }), /near-small/); assert.match(wrong((f) => { line(f, 'crossing').draw = ['nowhere'] }), /isn't on the map/) })
test('the film in a copy that goes up says what ours says, and every picture has its own yes', () => {
  const made = () => ({ format: 3, title: sample.title, lines: structuredClone(sample.lines ?? []), shots: structuredClone(sample.shots), pics: Object.fromEntries(Object.entries(sample.pics as Record<string, any>).map(([k, p]) => [k, { alt: (p.alt ?? '').trim(), w: 9, h: 9, sizes: [{ src: `img/${k}.webp`, w: 9 }], ...(p.find && p.opens ? { id: p.find } : {}), ...(p.ways ? { ways: p.ways } : {}), ...(p.eyes ? { eyes: p.eyes } : {}) }])) }) as any
  const yes = { goes: () => true, whole: () => false, has: () => true }, found = Object.entries(sample.pics as Record<string, any>).find(([, p]) => p.find)![1].find
  const apart = (change: (f: any, ours: any) => void, o = {}) => { const f = made(), ours = structuredClone(sample); change(f, ours); return filmApart(f, ours, { ...yes, ...o }).join('\n') }
  assert.equal(apart(() => {}), '')
  assert.match(apart((f) => { f.shots[1].says[0].t += ' And more.' }), /Shot 2 of the film isn't the same/); assert.match(apart((f) => { f.shots.pop() }), /shots and ours has/); assert.match(apart((f) => { f.notes = 'x' }), /"notes"/)
  assert.match(apart((f) => { f.pics.june.online = 'x' }), /"online", which stays home/); assert.match(apart((f) => { f.pics.june.alt = 'Somebody' }), /says something ours doesn't/); assert.match(apart((f) => { f.pics.extra = f.pics.june }), /extra isn't in ours/); assert.match(apart((f) => { delete f.pics.june }), /june is missing/)
  assert.match(apart(() => {}, { goes: (id: string) => id !== found }), /isn't marked to go up/); assert.match(apart((_, ours) => { delete ours.pics.hills.online }), /why it may go up/); assert.match(apart(() => {}, { has: (src: string) => src !== 'img/june.webp' }), /isn't in the copy/)
  assert.match(apart((_, ours) => { ours.pics.june.crop = [0, 0, .5, .5] }, { whole: () => true }), /only be shown whole/)
  assert.match(filmApart(made(), null, yes).join(), /none in stories/)
})
