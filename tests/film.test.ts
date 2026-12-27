import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error plain scripts
import { filmWrong } from '../tools/site/film.mjs'
// @ts-expect-error plain scripts
import { filmApart, lineFor, notCleared } from '../host/check-film.mjs'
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
test('a photo opens out only from under last names, and never one that may not be cut', () => {
  const last = (change: (s: any) => void) => wrong((f) => change(f.shots.at(-1)))
  for (const x of [0, 1, 1.2, '.5', null]) assert.match(last((s) => { s.opens = x }), /can't open out/, String(x))
  assert.match(last((s) => { delete s.tree }), /can't open out/); assert.match(last((s) => { s.tree = [] }), /can't open out/); assert.match(last((s) => { s.whole = true }), /can't open out/)
  assert.match(wrong((f) => { f.shots.find((s: any) => s.kind === 'paper').opens = .5 }), /can't open out/)
})
test('a road is drawn by where the keys stop', () => { for (const over of [[.3, .3], [.5, .2], [-.1, .4], [.2, .7], [.2], [], .4, ['a', 'b']]) assert.match(wrong((f) => { f.lines.find((l: any) => l.over).over = over }), /drawn by where the keys stop/, JSON.stringify(over)) })
test('a button of its own is for a page that opens, in a few words', () => {
  const page = (change: (s: any, f: any) => void) => wrong((f) => change(f.shots.find((s: any) => s.press), f))
  for (const x of ['', ' ', 'See everything there is on this page', 4]) assert.match(page((s) => { s.press = x }), /its own button/, String(x))
  assert.match(page((s, f) => { delete f.pics[s.pic].opens }), /its own button/); assert.match(wrong((f) => { f.shots.at(-1).press = 'See It' }), /its own button/); assert.match(page((s) => { s.press = 'See \u2014 It' }), /dash/)
})
test('the film in a copy that goes up says what ours says, and every picture has its own yes', () => {
  const made = () => ({ format: 3, title: sample.title, lines: structuredClone(sample.lines ?? []), shots: structuredClone(sample.shots), pics: Object.fromEntries(Object.entries(sample.pics as Record<string, any>).map(([k, p]) => [k, { alt: (p.alt ?? '').trim(), w: 9, h: 9, sizes: [{ src: `img/${k}.webp`, w: 9 }], ...(p.find && p.opens ? { id: p.find } : {}), ...(p.ways ? { ways: p.ways } : {}), ...(p.eyes ? { eyes: p.eyes } : {}) }])) }) as any
  const yes = { goes: () => true, whole: () => false, has: () => true, cleared: () => null }, found = Object.entries(sample.pics as Record<string, any>).find(([, p]) => p.find)![1].find
  const apart = (change: (f: any, ours: any) => void, o = {}) => { const f = made(), ours = structuredClone(sample); change(f, ours); return filmApart(f, ours, { ...yes, ...o }).join('\n') }
  assert.equal(apart(() => {}), '')
  assert.match(apart((f) => { f.shots[1].says[0].t += ' And more.' }), /Shot 2 of the film isn't the same/); assert.match(apart((f) => { f.shots.pop() }), /shots and ours has/); assert.match(apart((f) => { f.notes = 'x' }), /"notes"/)
  assert.match(apart((f) => { f.pics.june.online = 'x' }), /"online", which stays home/); assert.match(apart((f) => { f.pics.june.alt = 'Somebody' }), /says something ours doesn't/); assert.match(apart((f) => { f.pics.extra = f.pics.june }), /extra isn't in ours/); assert.match(apart((f) => { delete f.pics.june }), /june is missing/)
  assert.match(apart(() => {}, { goes: (id: string) => id !== found }), /isn't marked to go up/); assert.match(apart((_, ours) => { delete ours.pics.hills.online }), /why it may go up/); assert.match(apart(() => {}, { has: (src: string) => src !== 'img/june.webp' }), /isn't in the copy/)
  // A picture with a rule is shown whole: not cut, trimmed, moved in on or marked, whichever of those the film asks for.
  const june = sample.pics.june.find, ruled = (change: (ours: any, shot: any) => void) => apart((f, ours) => { change(ours, ours.shots.find((s: any) => s.pic === 'june')); f.shots = structuredClone(ours.shots) }, { whole: (id: string) => id === june })
  assert.equal(ruled(() => {}), '')
  for (const [change, says] of [[(o: any) => { o.pics.june.crop = [0, 0, .5, .5] }, /is cut/], [(o: any) => { o.pics.june.trim = true }, /is trimmed/], [(_: any, s: any) => { delete s.whole }, /isn't shown whole/], [(_: any, s: any) => { s.says[0].look = [0, 0, .5, .5] }, /moved in on/], [(_: any, s: any) => { s.says[0].near = [0, 0, .5, .5] }, /for a phone/], [(_: any, s: any) => { s.says[0].mark = [[0, 0, .1, .1]] }, /is marked/]] as const) { const said = ruled(change); assert.match(said, says); assert.match(said, /may only be shown whole/) }
  assert.match(filmApart(made(), null, yes).join(), /none in stories/)
})
test('the film can’t give its own pictures permission', () => {
  const o = { sum: 'abc', goes: (id: string) => id === 'yes', person: (id: string) => id === 'p1' }, no = (said: any, more = {}) => notCleared(said, { ...o, ...more })
  for (const said of [{ find: 'yes' }, { people: ['p1'] }, { rights: 'The family’s', where: 'hosted too' }]) { assert.equal(no({ sha256: 'abc', ...said }), null); assert.match(no({ sha256: 'old', ...said }), /isn't the file/); assert.match(no({ sha256: 'abc', ...said }, { sum: null }), /isn't the file/) }
  assert.match(no(undefined), /nothing outside the film/); assert.match(no({ sha256: 'abc' }), /one reason/); assert.match(no({ sha256: 'abc', find: 'no', rights: 'x', where: 'hosted too' }), /one reason/)
  for (const said of [{ find: 'no' }, { people: [] }, { people: ['p1', 'p2'] }, { rights: '', where: 'hosted too' }, { rights: 'x', where: 'this Mac only' }, { rights: 'x' }, { rights: 'x', where: 'hosted too', hosting: 'held' }]) assert.ok(no({ sha256: 'abc', ...said }), JSON.stringify(said))
  // One line for everything we made, and still one exact file at a time.
  const list = { pictures: { yard: { sha256: 'abc', find: 'yes' } }, made: { rights: 'We drew it', where: 'hosted too', files: { map: 'abc', old: 'before' } } }, line = (k: string, l: any = list) => no(lineFor(l, k))
  assert.equal(line('yard'), null); assert.equal(line('map'), null); assert.match(line('old'), /isn't the file/)
  for (const k of ['other', 'toString']) assert.match(line(k), /nothing outside the film/); for (const l of [null, {}, { made: { rights: 'x', where: 'hosted too' } }]) assert.match(line('map', l), /nothing outside the film/)
  assert.ok(line('map', { made: { ...list.made, where: 'this Mac only' } })); assert.ok(line('map', { made: { ...list.made, hosting: 'held' } }))
  // Its own word isn't enough for any picture, whatever it says.
  const ours: any = { title: 'T', lines: [], pics: { yard: { file: 'yard.jpg', alt: 'A yard', online: 'The family’s own photo' }, map: { file: 'map.jpg', alt: 'A map', online: 'Our own map' } }, shots: [{ at: 'a', kind: 'photo', pic: 'yard' }, { at: 'b', kind: 'paper', pic: 'map' }] }
  const film = { format: 3, title: 'T', lines: [], shots: ours.shots, pics: Object.fromEntries(Object.entries(ours.pics).map(([k, p]: any) => [k, { alt: p.alt, w: 1, h: 1, sizes: [{ src: k }] }])) }, look = (cleared: (k: string) => string | null) => filmApart(film, ours, { goes: () => true, whole: () => false, has: () => true, cleared })
  assert.deepEqual(look(() => null), []); assert.deepEqual(look(() => notCleared(undefined, o)), ['yard', 'map'].map((k) => `The film's picture ${k} can't go up: nothing outside the film says it may go up`))
})
