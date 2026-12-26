import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error plain scripts
import { filmWrong } from '../tools/site/film.mjs'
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
