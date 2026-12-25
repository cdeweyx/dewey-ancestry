import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
// @ts-expect-error plain scripts
import { checkFiles, realNames } from '../tools/site/check-private.mjs'
// @ts-expect-error plain scripts
import { keepWhole, censusTitles, cleanPerson, credit, heldFiles, joinLines, lineCuts, licenseOf, listPictures, lostMark, pack, sizeNote, switchedOn, unsettled } from '../tools/site/pack.mjs'
// @ts-expect-error plain scripts
import { marriedOn } from '../tools/site/couples.mjs'
// @ts-expect-error plain scripts
import { noteIn, notesIn } from '../tools/site/shown.mjs'
// @ts-expect-error plain scripts
import { changed, stampOf } from '../tools/still/stamp.mjs'
// @ts-expect-error plain scripts
import { otherFaces } from '../tools/still/retake.mjs'
// @ts-expect-error plain scripts
import { listFirst, nameFirst, PHONE, tooHeavy, weigh } from '../tools/site/first-visit.mjs'
// @ts-expect-error plain scripts
import { split } from '../tools/site/split.mjs'
import { nearestSea, seaIn } from '../app/src/views/sea.ts'
import { addRest } from '../app/src/data/rest.ts'
import { isNewer, renew, tryAgain } from '../app/src/news.ts'
// @ts-expect-error plain scripts
import { packChapters, readChapters, isTitled } from '../tools/site/chapters.mjs'
// @ts-expect-error plain scripts
import { fingerprint, traces, verify } from '../tools/site/verify.mjs'
// @ts-expect-error plain scripts
import { startServer } from '../server/server.mjs'
import { areMarried, buildFamily, doubtOf, heardDoubt } from '../app/src/data/family.ts'
import { isBeside, onTop, roomIn, slideFor } from '../app/src/views/summary/room.ts'
import { hasAny, linesOf, meetOf, surenessOf } from '../app/src/views/summary/story.ts'

const box = mkdtempSync(path.join(os.tmpdir(), 'dewey-test-'))
after(() => rmSync(box, { recursive: true, force: true }))
const samples = path.resolve(import.meta.dirname, '../samples')
const sample = () => JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8'))
const dist = path.join(box, 'dist')
mkdirSync(dist)
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><title>x</title><script type="module" src="./a.js"></script>')
writeFileSync(path.join(dist, 'a.js'), '1')
const finds = path.join(box, 'finds')
mkdirSync(path.join(finds, 'ready'), { recursive: true })
for (const [n, c] of [['one', '#a33'], ['two', '#3a3'], ['three', '#33a']]) await sharp({ create: { width: 900, height: 700, channels: 3, background: c } }).withExif({ IFD0: { Copyright: 'camera-secret' } }).jpeg().toFile(path.join(finds, `ready/${n}.jpg`))
const item = (id: string, extra = {}) => ({ id, file: `ready/${id}.jpg`, face: `ready/${id}.jpg`, kind: 'Photo', people: ['p2'], title: id, caption: '', label: 'Probably', rights: 'Public domain', ...extra })
const make = (o: any = {}) => { const out = path.join(box, `out-${Math.random().toString(36).slice(2)}`); return pack({ family: sample(), finds: { items: [] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, ...o }).then((r: any) => ({ out, r, site: JSON.parse(readFileSync(path.join(out, 'data/site.json'), 'utf8')) })) }
const all = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? all(f) : [f] })

test('a label or a picture changes on the next build, and nothing is left behind', async () => {
  const a = await make({ finds: { items: [item('one'), item('two', { label: 'Family story' })] } })
  const pics = (s: any) => s.site.people.find((p: any) => p.id === 'p2').pictures
  assert.deepEqual(pics(a).map((x: any) => [x.id, x.label]), [['one', 'Probably'], ['two', 'Family story']])
  const b = await make({ finds: { items: [item('two')] } })
  assert.deepEqual(pics(b).map((x: any) => [x.id, x.label]), [['two', 'Probably']])
  const gone = pics(a)[0].sizes[0].src.slice(4, 20)
  assert.ok(!all(b.out).some((f) => f.includes(gone)))
  const c = await make({ finds: { items: [item('one'), item('two')] }, off: ['one'] })
  assert.deepEqual(pics(c).map((x: any) => x.id), ['two'])
})
test('a picture with a rule against cutting it goes in whole: no face, no part of it, and nothing smaller made', async () => {
  // The same picture with the rule and without. Only its own sizes may be there, and all of them at its own shape.
  const team = item('one', { kind: 'Record', zoom: [0.1, 0.4, 0.5, 0.1], face: undefined }), group = item('two'), own = item('three'), find = { items: [team, group, own] }
  const go = async (o: any) => { const { out, site } = await make({ finds: find, ...o }); return { files: all(path.join(out, 'img')).map((f) => path.basename(f)), pics: site.people.find((p: any) => p.id === 'p2').pictures, every: site.people.concat(site.relatives).flatMap((p: any) => p.pictures) } }
  const free = await go({}), kept = await go({ uncut: ['one', 'two', 'three'], portraits: ['three'] })
  assert.ok(free.pics[0].line && free.pics[0].zoom && free.pics[1].face, 'without a rule it’s cut'); assert.ok(kept.files.length < free.files.length)
  for (const x of kept.pics) { assert.equal(x.whole, true); assert.equal(x.zoom, null); assert.ok(!x.line); assert.equal(x.width / x.height, 900 / 700) }
  assert.deepEqual(kept.pics.map((x: any) => !!x.face), [false, false, true], 'only somebody’s own cut-out can still be their face')
  const mine = new Set(kept.every.flatMap((x: any) => [...x.sizes, ...(x.face ?? [])]).map((s: any) => path.basename(s.src))); assert.deepEqual(kept.files.filter((f) => !mine.has(f)), [])
  // One made into two by the couple on it is still the same picture.
  const x = { id: 'two-p3', people: ['p3'], from: 'a', face: 'b', zoom: [0, 0, 1, 1] }; assert.deepEqual(keepWhole([x, { ...x, id: 'two-more' }], ['two']).map((y: any) => [!!y.whole, y.face]), [[true, null], [false, 'b']])
})
test('a picture only one story uses keeps its mark, and a build that loses it stops', async () => {
  const list = { items: [item('one'), item('two', { wall: false })] }, { site } = await make({ finds: list }), pics = site.people.find((p: any) => p.id === 'p2').pictures
  assert.deepEqual(pics.map((x: any) => [x.id, x.wall]), [['one', undefined], ['two', false]]); assert.deepEqual(lostMark(site, list), [])
  delete pics[1].wall; assert.deepEqual(lostMark(site, list), ['two'])
})
test('the family file comes in two parts, and together they’re the whole of it', async () => {
  const { out, site } = await make({ finds: { items: [item('one'), item('two'), item('three', { wall: false })] } }), names = readdirSync(path.join(out, 'data'))
  const read = (kind: string) => JSON.parse(readFileSync(path.join(out, 'data', names.find((n) => n.startsWith(`${kind}-`))!), 'utf8'))
  const first = read('first'), rest = read('rest')
  assert.equal(first.rest, `data/${names.find((n) => n.startsWith('rest-'))}`)
  // The first part has every name, date, place and link, and nothing a page would say.
  for (const [i, p] of site.people.entries()) for (const k of ['id', 'name', 'places', 'spouses', 'children', 'back', 'relation']) assert.deepEqual(first.people[i][k], p[k])
  assert.ok(first.people.every((p: any) => !p.lines.length && !p.story && p.pictures.every((x: any) => x.face && x.sizes.length === 1 && !x.caption)))
  assert.ok(first.people.find((p: any) => p.id === 'p2').pictures.length === 1)
  delete first.rest; addRest(first, rest); assert.deepEqual({ ...first, stills: [] }, site)
  assert.deepEqual(split(site).rest, rest)
})
test('a first visit asks for everything at once, only what its screen needs, and stops the build when it’s too heavy', async () => {
  const parts = path.join(box, 'parts-first'), flight = path.join(parts, 'flight'); mkdirSync(flight, { recursive: true })
  for (const [n, size] of [['flight.js', 10], ['both.bin', 2000], ['small.webp', 3000], ['big.webp', 90_000]] as const) writeFileSync(path.join(flight, n), 'x'.repeat(size))
  writeFileSync(path.join(flight, 'first.json'), JSON.stringify({ phone: ['flight.js', 'both.bin', 'small.webp'], computer: ['flight.js', 'both.bin', 'big.webp'] }))
  const { out } = await make({ parts: { flight } }), on = (who: string) => weigh(out, who).files.map((f: any) => path.basename(f[0]))
  const html = readFileSync(path.join(out, 'index.html'), 'utf8')
  assert.ok(html.indexOf('data-family') < html.indexOf('<script type="module"') && html.includes(`media="${PHONE}"`))
  // The map's files wait in a template, which loads nothing by itself, and only an address with the map in it takes them out.
  assert.ok(!html.replace(/<template data-map>.*?<\/template>/s, '').includes('parts/flight')); assert.ok(html.indexOf('</template>') < html.indexOf('<script type="module"'))
  assert.ok(on('phone').includes('small.webp') && !on('phone').includes('big.webp') && on('computer').includes('big.webp') && !on('computer').includes('small.webp'))
  assert.deepEqual(tooHeavy(out), [])
  assert.match(tooHeavy(out, { phone: 3, computer: 6000 }).join(), /first visit on a phone is \d+ KB, over the 3 KB/)
  mkdirSync(path.join(out, 'fonts'), { recursive: true }); writeFileSync(path.join(out, 'fonts/bodoni.woff2'), ''); assert.match(tooHeavy(out).join(), /typeface the look doesn't use is in the build: bodoni/); rmSync(path.join(out, 'fonts/bodoni.woff2'))
  writeFileSync(path.join(flight, 'first.json'), JSON.stringify({ phone: ['flight.js', 'gone.bin'], computer: ['flight.js'] }))
  await assert.rejects(make({ parts: { flight } }), /gone\.bin at the start, and it isn't there/)
  assert.throws(() => listFirst('<title>x</title>', { family: 'x' }), /no script/)
})
test('picture files say nothing: no names, no camera details', async () => {
  const { out } = await make({ finds: { items: [item('one')] } })
  for (const f of all(path.join(out, 'img'))) { assert.match(path.basename(f), /^[a-f0-9]{16}-\d+\.webp$/); assert.ok(!readFileSync(f).includes('camera-secret')) }
})
test('a find that’s held back can’t be opened from anywhere on the hosted copy, a story’s own picture included', async () => {
  const held = [item('two', { where: 'this Mac only', wall: false }), item('one', { where: 'hosted too', hosting: 'not for hosting until somebody decides' })], chapters = [{ slug: 'a', title: 'A', years: '', teaser: '', about: ['p2'], paragraphs: [{ text: 'x', how: [] }], pictures: held.map((x) => ({ id: x.id, caption: 'Porcupine caption', after: 0 })), open: [] }]
  const { out, site } = await make({ finds: { items: [...held, item('three', { where: 'hosted too', wall: false })] }, chapters, hosted: true }), told = all(path.join(out, 'data')).filter((f) => f.endsWith('.json')).map((f) => readFileSync(f, 'utf8')).join()
  assert.ok(!/"id":"(one|two)"|Porcupine/.test(told)); assert.deepEqual(site.people.flatMap((p: any) => p.pictures).map((x: any) => [x.id, x.wall]), [['three', false]])
})
test('a hosted build leaves out everything marked this Mac only', async () => {
  const items = [item('one'), item('two', { where: 'this Mac only' }), item('three', { where: 'hosted too' }), item('four', { where: 'hosted too', hosting: 'not for hosting until somebody decides' })]
  const { site, r } = await make({ finds: { items }, hosted: true })
  assert.deepEqual(site.people.flatMap((p: any) => p.pictures).map((x: any) => x.id), ['three'])
  assert.ok(r.leftOut >= 2)
})
test('a couple only a held-back gravestone proves is married on the hosted copy, and nothing there says how we know', async () => {
  // The made-up family says it in a line as well, so that goes first.
  const family = sample(), both = ['p1', 'p194'], bare = (p: any) => (both.includes(p.id) ? { ...p, lines: [], story: null, relation: 'Ancestor' } : p); family.people = family.people.map(bare); family.relatives = family.relatives.map(bare)
  const stone = (extra = {}) => item('two', { people: both, face: undefined, where: 'this Mac only', title: 'Porcupine gravestone', caption: 'At Porcupine Hill', reads: 'JOSEPHINE. Wife of WALTER MERROW', source: 'Photo by Porcupine', url: 'https://example.com/porcupine', ...extra })
  const go = async (items: any[], hosted: boolean) => { const { out, site } = await make({ family: structuredClone(family), finds: { items }, hosted }), f = buildFamily(site); return { wed: areMarried(f, f.get('p1')!, f.get('p194')!), wrote: site.people.concat(site.relatives).some((p: any) => p.wed), text: all(out).filter((x) => /\.(json|html|js)$/.test(x)).map((x) => readFileSync(x, 'utf8')).join(), files: all(path.join(out, 'img')).length } }
  assert.equal((await go([], true)).wed, false, 'nothing else proves it')
  const up = await go([stone()], true); assert.ok(up.wed && up.wrote); assert.doesNotMatch(up.text, /porcupine|JOSEPHINE\. Wife|"id":"two"/i); assert.equal(up.files, (await go([], true)).files)
  // One marked to go up, but held for now, is the same.
  const held = await go([stone({ where: 'hosted too', hosting: 'not for hosting yet' })], true); assert.ok(held.wed); assert.doesNotMatch(held.text, /porcupine/i)
  // On this Mac the stone is there to say it itself.
  const mac = await go([stone()], false); assert.ok(mac.wed && !mac.wrote); assert.match(mac.text, /Porcupine/)
  assert.equal((await go([stone({ reads: 'JOSEPHINE HALE 1865' })], true)).wed, false, 'a stone that doesn’t say so proves nothing')
})
test('the stills of the Overview go up only when their folder is marked, and only with the faces and names of this build', async () => {
  const still = path.join(box, 'still'); mkdirSync(still); await sharp({ create: { width: 60, height: 40, channels: 3, background: '#a33' } }).webp().toFile(path.join(still, 'phone.webp'))
  const say = (o = {}) => writeFileSync(path.join(still, 'stills.json'), JSON.stringify([{ file: 'phone.webp', who: 'phone', media: '(max-width: 760px)', ground: [1, 0, 0, 0, 1, 0, 0, 0, 1], at: [[390, 844, 1, 0, 0, 0, 1, 0, 0, 0, 1]], people: [['p2', 0, 0, 1, 1]], faces: {}, names: { p2: sample().people.find((p: any) => p.id === 'p2').name.short }, ...o }]))
  say(); await assert.rejects(make({ whole: true, family: { ...sample(), madeUp: true } }), /made-up family, and a real build never/); await assert.rejects(make({ parts: { still }, hosted: true, whole: true }), /stills of the Overview are missing, or aren't marked/)
  assert.deepEqual((await make({ parts: { still }, hosted: true })).site.stills, [], 'nothing goes up without the mark')
  writeFileSync(path.join(still, 'hosted-ok'), '')
  const { site, out } = await make({ parts: { still }, hosted: true }), html = readFileSync(path.join(out, 'index.html'), 'utf8'), [src] = site.stills, said = JSON.parse(/<script type="application\/json" data-stills>(.+?)<\/script>/.exec(html)![1])
  assert.ok(existsSync(path.join(out, src)) && html.includes(`href="${src}" as="image" media="(max-width: 760px)"`) && html.indexOf('data-stills') < html.indexOf('<script type="module"'), 'it’s asked for at the top of the page')
  assert.deepEqual(Object.keys(said[0]).sort(), ['at', 'ground', 'media', 'people', 'src']); assert.ok(weigh(out, 'phone').files.some((f: any) => f[0] === src) && !weigh(out, 'computer').files.some((f: any) => f[0] === src))
  assert.ok(!readFileSync(path.join(out, /data\/first-[^"]+/.exec(html)![0]), 'utf8').includes('stills'))
  const map = path.join(box, 'map-now'), family = path.join(box, 'family-now.json'), face = path.join(box, 'face-now'); mkdirSync(map); writeFileSync(path.join(map, 'flight.js'), 'one'); writeFileSync(family, '{}'); writeFileSync(face, 'a')
  const stamp = (crops = {}) => stampOf({ family, map, faces: [{ id: 'p2', face }], crops }), then = stamp(), go = (o = {}) => make({ parts: { still }, hosted: true, taken: stamp(), ...o })
  await assert.rejects(go(), /from before a change in the family file and the map’s files and the faces/, 'stills that don’t say what they were taken from')
  writeFileSync(path.join(still, 'stamp.json'), JSON.stringify(then)); assert.equal((await go()).site.stills.length, 1); writeFileSync(path.join(map, 'hosted-ok'), ''); assert.deepEqual(stamp(), then, 'the mark for hosting is no change')
  assert.deepEqual(changed(then, stamp({ p2: [0, 0, 1] })), ['the faces'])
  for (const [file, says] of [[path.join(map, 'flight.js'), 'the map’s files'], [family, 'the family file'], [face, 'the faces']]) { const was = readFileSync(file); writeFileSync(file, '{"new":1}'); await assert.rejects(go(), new RegExp(`from before a change in ${says}: take them again with npm run stills`)); assert.deepEqual((await go({ trying: true })).site.stills, [], 'a trial leaves them out'); writeFileSync(file, was) }
  say({ names: { p2: 'Somebody Else' } }); await assert.rejects(make({ parts: { still }, hosted: true }), /older picture or name of p2/)
  say({ faces: { p2: '0123456789abcdef-1.webp' } }); await assert.rejects(make({ parts: { still }, hosted: true }), /older picture or name of p2/)
})
test('a small print cut from a held-back picture stays home with it', async () => {
  const records = path.join(box, 'prints'); mkdirSync(records); writeFileSync(path.join(records, 'hosted-ok'), '')
  for (const [n, c] of [['1', '#123'], ['2', '#321']]) await sharp({ create: { width: 40, height: 30, channels: 3, background: c } }).jpeg().toFile(path.join(records, `${n}.jpg`))
  writeFileSync(path.join(records, 'index.json'), JSON.stringify({ p2: { file: '1.jpg', w: 40, h: 30, find: 'one' }, p3: { file: '2.jpg', w: 40, h: 30, find: 'two' } }))
  const items = [item('one', { kind: 'Record', face: undefined, where: 'hosted too' }), item('two', { kind: 'Record', face: undefined, people: ['p3'], where: 'this Mac only' })]
  const { out, site } = await make({ parts: { records }, hosted: true, finds: { items } })
  assert.deepEqual(Object.keys(site.records), ['p2'])
  assert.ok(!all(out).some((f) => path.basename(f) === '2.jpg'))
})
test('a view’s own files come along, and go up only with their mark', async () => {
  const views = path.join(box, 'views'); mkdirSync(path.join(views, 'tree'), { recursive: true }); writeFileSync(path.join(views, 'tree/lines.json'), '[1]')
  const { out, site } = await make({ parts: { views } })
  assert.match(site.views.tree, /^parts\/view_tree-[0-9a-f]{10}\/$/); assert.equal(readFileSync(path.join(out, site.views.tree, 'lines.json'), 'utf8'), '[1]')
  assert.deepEqual((await make({ parts: { views }, hosted: true })).site.views, {})
  writeFileSync(path.join(views, 'tree/hosted-ok'), ''); assert.ok((await make({ parts: { views }, hosted: true })).site.views.tree)
  assert.deepEqual((await make({ parts: { views }, on: ['summary'] })).site.views, {}, 'a view that isn’t switched on keeps its files home'); assert.ok((await make({ parts: { views }, on: ['tree'] })).site.views.tree)
})
test('a view that’s switched on can’t go out without its files', async () => {
  const code = path.join(box, 'code'), view = (n: string, on: boolean, takes: string) => { mkdirSync(path.join(code, n), { recursive: true }); writeFileSync(path.join(code, n, 'ready.ts'), `/** True puts */\nexport default ${on}\n`); writeFileSync(path.join(code, n, 'index.tsx'), `export default function V({ f, ${takes} }: ViewProps) {}`) }
  view('tree', true, 'size'); view('timeline', true, 'base'); view('places', false, 'base'); view('summary', true, 'size'); writeFileSync(path.join(code, 'summary/index.tsx'), 'export default function V(v: ViewProps) { const { f, base } = v }'); const at = switchedOn(code); assert.deepEqual(at, { on: ['summary', 'timeline', 'tree'], needs: ['summary', 'timeline'] }); at.needs.shift()
  const views = path.join(box, 'lost'); mkdirSync(views); await assert.rejects(make({ parts: { views }, ...at }), /timeline is switched on and its files are missing/)
  mkdirSync(path.join(views, 'timeline')); writeFileSync(path.join(views, 'timeline/moments.json'), '{}'); assert.ok((await make({ parts: { views }, ...at })).site.views.timeline)
  await assert.rejects(make({ parts: { views }, ...at, hosted: true }), /its files are missing: they aren't marked for hosting/)
})
test('a view’s own files never name a record that stays on this Mac', async () => {
  const views = path.join(box, 'named'); mkdirSync(path.join(views, 'timeline'), { recursive: true }); writeFileSync(path.join(views, 'timeline/hosted-ok'), '')
  writeFileSync(path.join(views, 'timeline/moments.json'), JSON.stringify({ moments: [{ id: 'a', text: 'Kept', picture: 'home' }, { id: 'b', picture: 'one' }, { id: 'home' }], looks: { home: 1, one: 2 }, list: ['home-p2', 'one'] }))
  const items = [item('one', { where: 'hosted too' }), item('home', { where: 'this Mac only' })], read = (x: { out: string, site: any }) => JSON.parse(readFileSync(path.join(x.out, x.site.views.timeline, 'moments.json'), 'utf8'))
  assert.deepEqual(read(await make({ parts: { views }, finds: { items }, hosted: true })), { moments: [{ id: 'a', text: 'Kept' }, { id: 'b', picture: 'one' }], looks: { one: 2 }, list: ['one'] })
  assert.equal(read(await make({ parts: { views }, finds: { items } })).moments.length, 3, 'and this Mac has them all')
})
// ---- the Summary's story. Private screens are left out while the hosted copy is made, so these read every file in it.
const screen = (o: any = {}) => ({ kind: 'place', find: 'one', words: 'A plain sentence.', label: 'On record', people: ['p1'], hosted: null, ...o })
const tale = (...screens: any[]) => ({ title: 'T', opening: 'O', cover: { find: 'one', caption: 'Nobody knows whose this is.' }, chapters: [{ year: 1900, title: 'C', screens }] })
const three = { items: [item('one', { where: 'hosted too' }), item('two', { where: 'this Mac only' }), item('three', { where: 'hosted too' })] }
const told = (story: any, o: any = {}) => make({ story, finds: three, ...o }).then((x: any) => ({ ...x, text: x.site.views.summary ? readFileSync(path.join(x.out, x.site.views.summary, 'story.json'), 'utf8') : '' }))
const everyWord = (out: string) => all(out).map((f) => f + (/\.(json|js|html|txt)$/.test(f) ? readFileSync(f, 'utf8') : '')).join('\n')
const cutsIn = (text: string) => [...text.matchAll(/img\/([0-9a-f]{16})-/g)].map((m) => m[1])

test('the hosted story never has a private screen’s words, picture or id, and shows what may go up in its place', async () => {
  const story = tale(screen({ kind: 'ink', find: 'two', words: 'The secret porcupine sentence.', ink_words: 'Porcupine ink', caption: 'Porcupine caption', source: 'Porcupine source', why: 'x', hosted: { find: 'three', file: 'ready/three.jpg', words: 'The public sentence.', ink_words: null } }),
    screen({ find: 'two', words: 'Kept words.', ink_words: 'Porcupine ink', hosted: { find: null, file: null, words: null } }))
  const mac = await told(story), up = await told(story, { hosted: true }), s = JSON.parse(up.text), words = everyWord(up.out)
  assert.match(mac.text, /secret porcupine/); assert.match(mac.text, /Porcupine source/); assert.match(mac.text, /"id":"two"/)
  assert.doesNotMatch(words, /porcupine/i); assert.doesNotMatch(words, /"two"|two\.jpg/)
  assert.deepEqual(s.chapters[0].screens.map((x: any) => [x.kind, x.words, x.pic?.id ?? null]), [['place', 'The public sentence.', 'three'], ['words', 'Kept words.', null]])
  const more = await told(tale(screen({ find: 'two', words: 'A start.', hosted: { find: null, file: null, words: 'A start. And more.' } })), { hosted: true }); assert.match(more.text, /A start\. And more/)
  const own = JSON.parse(mac.text).chapters[0].screens[0].pic.wide.sizes[0].src.slice(4, 20)
  assert.ok(cutsIn(mac.text).includes(own)); assert.ok(!all(up.out).some((f) => f.includes(own)), 'nor any size of the picture')
  assert.ok(existsSync(path.join(up.out, up.site.views.summary, 'hosted-ok'))); assert.notEqual(up.site.views.summary, mac.site.views.summary)
})
test('a screen that doesn’t say what goes online stops the hosted copy, and only that one', async () => {
  const s: any = screen(); delete s.hosted
  await assert.rejects(told(tale(screen(), s), { hosted: true }), /Screen 2 of 1900 doesn't say what goes online/); assert.ok((await told(tale(screen(), s))).text)
  await assert.rejects(told(tale(screen({ hosted: undefined })), { hosted: true }), /doesn't say/); await assert.rejects(told(tale(screen({ hosted: {} })), { hosted: true }), /can't read/); await assert.rejects(told(tale(screen({ hosted: false })), { hosted: true }), /can't read/)
})
test('a picture that stays on this Mac stops the hosted copy, and so does a strip cut from one', async () => {
  await assert.rejects(told(tale(screen({ find: 'two' })), { hosted: true }), /isn't going online/)
  await assert.rejects(told(tale(screen({ kind: 'ink', find: 'two' })), { hosted: true, looks: { two: { look: [0.1, 0.4, 0.8, 0.1] } } }), /isn't going online/)
  await assert.rejects(told({ ...tale(screen()), cover: { find: 'two' } }, { hosted: true }), /isn't going online/)
})
test('a page inside a section can be shown, one held back can’t, and two screens can show two parts of one page', async () => {
  const section = (o: any = {}) => ({ id: 'sec', people: ['p1'], year: 1850, title: 'S', text: 'x', label: 'Probably', why: '', missing: '', source: '', where: 'hosted too', named: [{ id: 'sec-tom', name: 'Tom', year: 1850, age: '', text: 'x', file: 'ready/three.jpg', where: 'hosted too', rights: 'Free to use', source: 'x', says: 'x' }], ...o })
  const story = tale(screen({ kind: 'ink', find: 'sec-tom' })), withIt = (o?: any) => ({ finds: { ...three, sections: [section(o)] }, hosted: true })
  assert.equal(JSON.parse((await told(story, withIt())).text).chapters[0].screens[0].pic.id, 'sec-tom')
  await assert.rejects(told(story, withIt({ where: 'this Mac only' })), /isn't going online/); await assert.rejects(told(story), /isn't in the finds list/)
  const both = tale(screen({ kind: 'ink' }), screen({ kind: 'ink, same picture held', words: 'The cook.' })), looks = { one: { look: [0, 0, 1, 0.2] }, 'one#2': { look: [0, 0.5, 1, 0.1] } }
  assert.deepEqual(JSON.parse((await told(both, { looks })).text).chapters[0].screens.map((x: any) => [x.hold ?? false, x.pic?.wide.h]), [[false, 140], [false, 70]])
})
test('the story comes along only when the Summary is switched on, and then it has to be there', async () => {
  const story = tale(screen({ kind: 'ink' }))
  assert.equal((await told(story, { on: ['tree'] })).site.views.summary, undefined); assert.ok((await told(story, { on: ['summary'], needs: ['summary'] })).site.views.summary)
  await assert.rejects(told(null, { on: ['summary'], needs: ['summary'] }), /summary is switched on and its files are missing/)
})
test('with no story, or a folder of its own files, the build is what it was', async () => {
  const { site } = await make({ finds: three }); assert.deepEqual(site.views, {})
  const views = path.join(box, 'views-too'); mkdirSync(path.join(views, 'summary'), { recursive: true })
  await assert.rejects(told(tale(screen()), { parts: { views } }), /Keep one/)
})
test('a picture that may only be shown whole is never cut, a small scan never grows, and a crop for a replaced file isn’t used', async () => {
  const whole = { items: [item('one', { where: 'hosted too', rights: 'CC BY-ND 4.0' })] }, look = [0.1, 0.4, 0.8, 0.1]
  await assert.rejects(told(tale(screen()), { finds: whole, looks: { one: { look } } }), /only be shown whole/)
  const kept = JSON.parse((await told(tale(screen({ kind: 'ink' })), { finds: { items: [{ ...whole.items[0], zoom: look }] } })).text).chapters[0].screens[0].pic
  assert.deepEqual([kept.wide.w, kept.wide.h, kept.phone.w], [900, 700, 900])
  const small = JSON.parse((await told(tale(screen()), { finds: { items: [item('one', { missing: 'Show it no wider than about 300 pixels.' })] }, looks: { one: { look: [0, 0, 0.5, 0.5] } } })).text).chapters[0].screens[0].pic
  assert.equal(small.wide.max, 150)
  assert.equal(JSON.parse((await told(tale(screen()), { looks: { one: { of: 'another file', look } } })).text).chapters[0].screens[0].pic.wide.h, 700)
})
test('the story links only the people a screen lists, keeps the cover’s caption, and refuses what can’t be shown', async () => {
  const s = JSON.parse((await told(tale(screen({ words: 'Walter met Josephine Merrow and Raymond.', people: ['p1', 'p194'] }), screen({ find: 'three', words: 'Here is [the welder](p1), Walter.' })))).text)
  assert.equal(s.chapters[0].screens[0].words, '[Walter](p1) met [Josephine Merrow](p194) and Raymond.'); assert.equal(s.chapters[0].screens[1].words, 'Here is [the welder](p1), Walter.')
  assert.equal(s.cover.caption, 'Nobody knows whose this is.')
  for (const [bad, why] of [[{ words: 'One \u2014 two' }, /em dash/], [{ label: 'Surely' }, /four labels/], [{ people: ['p777'] }, /p777/], [{ words: '[Nobody](p777)' }, /p777/]] as const) await assert.rejects(told(tale(screen(bad))), why)
})
test('a chapter ends with the line down to today only when the story asks, and doubt stays on the step it’s about', async () => {
  const one = tale(screen()), asked = { ...one, chapters: [{ ...one.chapters[0], line: 'p4' }] }, made = await told(asked), f = buildFamily(made.site), c = JSON.parse(made.text).chapters[0]
  const [line] = linesOf(f, c); assert.equal(line[0].person.id, 'p4'); assert.equal(line.at(-1)!.person.id, 'you')
  for (const [i, x] of line.slice(1).entries()) assert.ok(x.person.parents.some((q) => q.id === line[i].person.id), 'every step is parent to child')
  assert.deepEqual(linesOf(f, JSON.parse((await told(one)).text).chapters[0]), [])
  const step = (id: string, up?: string, label?: any): any => ({ person: { id, parents: up ? [{ id: up, label }] : [] } })
  const unsure = [step('a'), step('b', 'a', 'Probably'), step('c', 'b', 'On record'), step('d', 'c')]; assert.deepEqual(unsure.slice(1).map((x, i) => doubtOf(unsure[i], x)), ['Probably', '', ''], 'only the step that’s probable is broken')
  assert.equal(doubtOf(step('a'), step('b', 'a', 'In the family tree')), 'Family story'); assert.deepEqual((['Probably', 'Family story', "We don't know"] as const).map((l) => heardDoubt(l, 'Ann')), ['probably Ann’s child', 'Ann’s child: Family story', 'Ann’s child: We don’t know'])
  assert.equal(surenessOf(unsure, [{ label: 'Probably' }]), '', 'and nothing under the line says it again')
  assert.equal(surenessOf([step('a'), step('b', 'a', 'On record')], [{ label: 'On record' }]), '')
  assert.equal(surenessOf([step('a'), step('b', 'a', 'On record')], [{ label: 'On record' }, { label: 'Probably' }, {}]), 'Probably', 'a line is never surer than its chapter')
  // A chapter stays bright while Find Someone has anybody from it: in its words or on its line.
  const some: any = { screens: [{ words: 'So [Ann](a) sailed.' }, { words: 'Nobody.' }] }; assert.deepEqual([['a'], ['b'], ['z'], []].map((x) => hasAny(some, [step('b')] as any, new Set(x))), [true, true, false, false])
  await assert.rejects(told({ ...one, chapters: [{ ...one.chapters[0], line: 'p777' }] }), /p777/)
})
test('a crop goes with the words it is for, whatever the order, and a long line can be set in rows', async () => {
  const cook = screen({ kind: 'ink', words: 'The cook was a widow.' }), kids = screen({ kind: 'ink', words: 'Six children lived there.' })
  const looks = { one: { look: [0, 0, 1, 0.2], for: 'children' }, 'one#2': { look: [0, 0.5, 1, 0.1], for: 'cook' } }
  const tall = async (...s: any[]) => JSON.parse((await told(tale(...s), { looks })).text).chapters[0].screens.map((x: any) => x.pic?.wide.h)
  assert.deepEqual(await tall(cook, kids), [70, 140]); assert.deepEqual(await tall(kids, cook), [140, 70])
  const rows = [[0, 0, 0.5, 0.1], [0.5, 0, 0.4, 0.1]], p = JSON.parse((await told(tale(screen({ kind: 'ink' })), { looks: { one: { look: [0, 0, 1, 0.1], phone: rows } } })).text).chapters[0].screens[0].pic
  assert.deepEqual([p.wide.w, p.wide.h, p.phone.w, p.phone.h], [900, 70, 450, 147])
  const both = JSON.parse((await told(tale(screen({ kind: 'ink' })), { looks: { one: { look: rows } } })).text).chapters[0].screens[0].pic; assert.deepEqual([both.wide.w, both.wide.h], [450, 147])
  await assert.rejects(told(tale(screen({ kind: 'ink' })), { looks: { one: { phone: [[0.5, 0, 0.6, 0.1]] } } }), /isn't inside/)
  // A line cut from a page shows more of the page on a computer, only when the page is a find in this copy too.
  const line = async (id: string) => JSON.parse((await told(tale(screen({ kind: 'ink' })), { looks: { one: { page: { id, look: [0, 0.2, 1, 0.5], mark: [0, 0.4, 1, 0.1] } } } })).text).chapters[0].screens[0].pic
  const more = await line('two'), alone = await line('nowhere'); assert.equal(more.id, 'one'); assert.deepEqual(more.wide.marks, [[0, 0.4, 1, 0.2]]); assert.equal(alone.wide.marks, undefined); assert.notDeepEqual(more.wide.sizes, alone.wide.sizes); assert.deepEqual(more.phone, alone.phone)
  assert.deepEqual([more.wide.page, more.phone.page, alone.wide.page], ['two', undefined, undefined], 'pressing it opens the page it shows')
  // The row that's about somebody is marked in every cut that has all of it, and in none that's only that row.
  const marked = async (look: number[], mark: any[]) => JSON.parse((await told(tale(screen({ kind: 'ink' })), { looks: { one: { look, mark } } })).text).chapters[0].screens[0].pic.wide.marks
  assert.deepEqual(await marked([0, 0.2, 1, 0.4], [0, 0.3, 1, 0.1]), [[0, 0.25, 1, 0.25]]); assert.deepEqual(await marked([0, 0.2, 1, 0.4], [[0, 0.2, 1, 0.1], [0, 0.4, 1, 0.1], [0, 0.9, 1, 0.1]]), [[0, 0, 1, 0.25], [0, 0.5, 1, 0.25]]); assert.equal(await marked([0, 0.3, 1, 0.1], [0, 0.3, 1, 0.1]), undefined); assert.equal(await marked([0, 0.5, 1, 0.4], [0, 0.3, 1, 0.1]), undefined)
})
test('two pictures can share a screen, and a private one never goes online with the public one', async () => {
  const pair = (o: any = {}) => tale(screen({ kind: 'face', also: { find: 'three', caption: 'Porcupine second' }, ...o })), one = (x: any) => JSON.parse(x.text).chapters[0].screens[0]
  assert.deepEqual([one(await told(pair(), { looks: { three: { look: [0, 0, 0.5, 0.5] } } })).also.pic.id, one(await told(pair(), { hosted: true })).also.caption], ['three', 'Porcupine second'])
  await assert.rejects(told(pair({ also: { find: 'two' } }), { hosted: true }), /isn't going online/)
  const up = await told(pair({ also: { find: 'two', caption: 'Porcupine second' }, hosted: { find: 'one', words: 'Public.' } }), { hosted: true }); assert.equal(one(up).also, undefined); assert.ok(!/orcupine|"two"/.test(everyWord(up.out)))
})
test('two lines meet at the first person they share, and lines that never part are one line', async () => {
  const step = (id: string): any => ({ person: { id, parents: [] } }), ids = (l: any[]) => l.map((x) => x.person.id).join('')
  const m = meetOf([['a', 'b', 'x', 'y'].map(step), ['c', 'x', 'y'].map(step)])!; assert.deepEqual([ids(m.sides[0]), ids(m.sides[1]), ids(m.on)], ['ab', 'c', 'xy'])
  assert.equal(meetOf([['a', 'x'].map(step), ['x'].map(step)]), null); assert.equal(meetOf([['a'].map(step), ['b'].map(step)]), null); assert.equal(meetOf([['a'].map(step)]), null)
  const one = tale(screen()), asked = (line: any) => told({ ...one, chapters: [{ ...one.chapters[0], line }] })
  assert.deepEqual(JSON.parse((await asked(['p4', 'p194'])).text).chapters[0].line, ['p4', 'p194']); await assert.rejects(asked(['p4', 'p777']), /p777/); await assert.rejects(asked(['p1', 'p2', 'p4']), /more than two/)
})
test('the Summary’s column is 800 wide and 148 from the edge, a small picture has its words beside it, and an open page is cleared by 24', () => {
  const cut = (w: number, h: number): any => ({ w, h, max: w }), at = (w: number) => roomIn(w, 900)
  assert.deepEqual([1440, 1280].map((w) => { const r = at(w); return [Math.round(r.left), Math.round(r.end - r.left), Math.round(w - r.end), r.tall] }), [[492, 800, 148, 440], [438, 694, 148, 400]])
  assert.deepEqual([cut(284, 403), cut(2000, 1200), cut(500, 400)].map((c) => isBeside(c, at(1440))), [true, false, false]); assert.equal(isBeside(cut(284, 403), at(800)), false, 'no room for the words there')
  assert.deepEqual([1440, 1280].map((w) => Math.round(at(w).end - slideFor(at(w), 532).by)), [884, 724]); assert.deepEqual(slideFor(at(1440), 0), { by: 0, wide: null })
  assert.deepEqual([[1280, 85], [1280, 119], [1024, 119]].map(([w, years]) => Math.round(w - 32 - years - roomIn(w, 720, 34, years).end)), [31, 14, 14], 'larger text makes the years wider, and the story ends clear of them')
  const thin = slideFor(at(1000), 532); assert.equal(Math.round(at(1000).left - thin.by + thin.wide!), 1000 - 532 - 24)
  assert.deepEqual([cut(2000, 1100), cut(700, 340), cut(800, 1100)].map((c) => onTop(c, at(1440))), [true, false, false])
})
test('the same story keeps its name, and a held picture is made once', async () => {
  const story = tale(screen({ kind: 'ink' }), screen({ kind: 'ink, same picture held', words: 'Mary was 16.' })), a = await told(story), b = await told(story), s = JSON.parse(a.text).chapters[0].screens
  assert.equal(a.site.views.summary, b.site.views.summary); assert.equal(s[1].hold, true); assert.equal(s[1].pic, undefined)
  const less = tale(screen(), screen({ find: 'three', removable: true }), screen({ find: 'one' })); less.chapters[0].screens.splice(1, 1); assert.equal(JSON.parse((await told(less)).text).chapters[0].screens.length, 2)
})

test('a picture’s license is named, linked, and kept to', () => {
  assert.deepEqual(licenseOf('CC BY-NC-ND 4.0: free with credit, no changes'), { license: { name: 'CC BY-NC-ND 4.0', url: 'https://creativecommons.org/licenses/by-nc-nd/4.0/deed.en' }, whole: true })
  assert.equal(licenseOf('CC BY-SA 3.0').whole, undefined)
  assert.deepEqual(licenseOf('Public domain'), {})
  const rights = 'Out of copyright: a public record this old. Credit Nasjonalarkivet / Digitalarkivet'
  assert.equal(credit({ source: 'National Archives of Norway, page 9', rights }), 'National Archives of Norway, page 9, through Digitalarkivet')
  assert.equal(credit({ source: 'Digitalarkivet, page 9', rights }), 'Digitalarkivet, page 9')
})
test('a picture outside the ready folder stops the build', async () => {
  await assert.rejects(make({ finds: { items: [item('one', { file: '../secret.jpg' })] } }), /ready folder/)
})
test('a husband or wife who goes missing stops the build by name, and a reworded line can’t do it unseen', async () => {
  // A made-up couple from the sample, married by one line on her page.
  const family = (line: string, more: any = {}) => { const s = sample(), all = [...s.people, ...s.relatives], her = all.find((p: any) => p.spouses?.length && p.name?.first && all.find((w: any) => w.id === p.spouses[0])?.name?.first), him = all.find((p: any) => p.id === her.spouses[0])
    for (const p of [her, him]) { p.story = null; p.relation = 'Grandparent'; p.lines = [] }
    her.lines = [{ text: line.replace('HIM', him.name.short).replace('HER', her.name.short), label: 'On record' }]; Object.assign(her, more.her?.(him)); return { s, her, him, pair: [her.id, him.id].sort().join('+') } }
  const was = family('Married HIM on May 8.'), before = marriedOn((await make({ family: was.s })).site); assert.deepEqual(before, [was.pair])
  const both = new RegExp(`${was.her.name.short}.*${was.him.name.short}|${was.him.name.short}.*${was.her.name.short}`)
  await make({ family: was.s, couples: { before } })
  // The line is reworded, or gone, and the marriage with it.
  for (const line of ['Set up house with HIM on May 8.', 'HER never married HIM.', 'Kept a shop.']) {
    await assert.rejects(make({ family: family(line).s, couples: { before } }), (e: Error) => both.test(e.message) && e.message.includes(was.pair), line)
    await make({ family: family(line).s, couples: { before, looked: { [was.pair]: 'The page was about somebody else' } } })
    await make({ family: family(line, { her: (him: any) => ({ spouseSays: { [him.id]: 'Husband' } }) }).s, couples: { before } })
    await make({ family: family(line, { her: (him: any) => ({ spouseSays: { [him.id]: 'Never married' } }) }).s, couples: { before } })
  }
  // What the family file calls them has to be on the site, whatever an earlier build showed.
  const cut = family('Kept a shop.', { her: (him: any) => ({ spouseSays: { [him.id]: 'Husband' }, spouses: [] }) }); await assert.rejects(make({ family: cut.s }), both)
  // Somebody who's left the family file isn't looked for.
  await make({ couples: { before: ['p777+p778'] } })
})
test('a label we don’t use stops the build', async () => {
  const family = sample(); family.people[3].lines = [{ text: 'x', label: 'Definitely' }]
  await assert.rejects(make({ family }), /truth labels/)
})
test('somebody taken out of the family file can’t leave a trace, and the old site stays up', async () => {
  const { out } = await make()
  const known = { p777: [fingerprint('Quentin Zebulon Marsh')] }
  const family = sample(); family.people[3].lines = [{ text: 'Shared a room with Quentin Zebulon Marsh.', label: 'Family story' }]
  await assert.rejects(pack({ family, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, known }), /p777/)
  assert.ok(existsSync(path.join(out, 'index.html')))
  // Somebody still here keeps their own name, even when part of it is the same as a name that's gone.
  const same = sample(); same.people[3].name = { ...same.people[3].name, full: 'Quentin Zebulon Marsh Tolliver', short: 'Quentin Tolliver' }
  await pack({ family: same, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out: path.join(box, 'same-name'), known })
  assert.deepEqual(traces('met quentin-zebulon marsh', new Map([[fingerprint('Quentin Zebulon Marsh'), 'p777']])), ['p777'])
})
test('a photo in both files shows once, whatever its captions say, and so does a piece cut from one', async () => {
  const at = path.join(box, 'twice'), dirs = { photos: path.join(at, 'photos'), finds: path.join(at, 'finds') }
  mkdirSync(dirs.photos, { recursive: true }); mkdirSync(path.join(dirs.finds, 'ready'), { recursive: true })
  // Made-up pictures: soft blobs, a different set for each.
  const make = (seed: number) => { let n = seed; const next = () => (n = (n * 48271) % 2147483647) / 2147483647; return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="450"><rect width="600" height="450" fill="#887"/>${Array.from({ length: 40 }, () => `<circle cx="${next() * 600}" cy="${next() * 450}" r="${20 + next() * 60}" fill="hsl(${next() * 360} 40% ${next() * 90}%)"/>`).join('')}</svg>`)).png().toBuffer() }
  const [lake, porch, hat] = await Promise.all([11, 222, 3333].map(make))
  const photo = (name: string) => path.join(dirs.photos, name), find = (name: string) => path.join(dirs.finds, 'ready', name)
  await sharp(lake).resize(300).jpeg({ quality: 60 }).toFile(photo('copy.jpg')); await sharp(porch).extract({ left: 200, top: 60, width: 260, height: 300 }).resize(720).modulate({ brightness: 1.1 }).jpeg().toFile(photo('piece.jpg')); await sharp(hat).jpeg().toFile(photo('hat.jpg'))
  await sharp(lake).jpeg().toFile(find('lake.jpg')); await sharp(porch).jpeg().toFile(find('porch.jpg'))
  const people = [{ id: 'a', name: { short: 'a' }, photo: { file: 'copy.jpg', caption: 'By the lake', more: [{ file: 'piece.jpg', caption: 'On a porch' }, { file: 'hat.jpg', caption: '' }] } }, { id: 'b', name: { short: 'b' }, photo: { file: 'copy.jpg', caption: '' } }]
  const item = (id: string, caption: string) => ({ id, kind: 'Photo', people: ['a'], caption, title: id, file: `ready/${id}.jpg` })
  const ids = async (one: string, two: string) => (await listPictures(people, { items: [item('lake', one), item('porch', two)] }, dirs)).map((x: any) => x.id)
  const once = ['face-b', 'lake', 'porch', 'more-a-1']
  assert.deepEqual(await ids('By the lake', 'On a porch'), once)
  assert.deepEqual(await ids('', ''), once); assert.deepEqual(await ids('Other words', ''), once)
})
test('a note to ourselves never gets onto a page', async () => {
  for (const bad of ['For the Summary only, not the Artifacts wall ("wall": false).', 'Four more are only probable: p400 and p407.', 'See living-2 on the list.', 'It’s at archive.org/details, image 7.', 'From finds.json, checked twice.', 'Born in undefined, Ohio', 'Don’t crop it to one face.', 'Please show it no wider than 800 pixels.', 'Not on the allow-list yet.', 'As noted in the Norway lane.', 'The parent links in the family file.', 'Ada, who confirmed this exact picture.', '“One, Two and Three.” Matched to “Two”.', 'That this is Walter is Probably.', 'Printed book, not opened', 'This is your great-aunt.']) assert.ok(noteIn(bad), bad)
  for (const good of ['The copy of the will was false, and he said so.', 'He lived on Mill Lane, by the wall that marks the crop.', 'Page 400 of the book, line 3.', 'The clerk wrote “do you own the family page?” in it.', 'That is Probably because the page is torn.', 'The label on it says who held it.', 'one-word-id.jpg']) assert.equal(noteIn(good), null, good)
  assert.equal(noteIn('Where do you live? Here.', 'reads'), null); assert.ok(noteIn('Where do you live? Here.', 'says'))
  assert.deepEqual(notesIn({ people: [{ id: 'p5', lines: [{ text: 'She and [Ada Merrow](p12) were there.', where: 'this Mac only', file: 'ready/a b.jpg' }] }] }, 'site.json'), [])
  const one = { parents: [{ id: 'q', says: 'Who is your father? Amos.' }] }; assert.equal(notesIn(one, 'x').length, 1); assert.deepEqual(notesIn(one, 'x', ['parents/q/says']), [])
  assert.deepEqual(Object.keys(cleanPerson({ id: 'p1', name: null, parents: [{ role: 'father', id: 'p2', record: 'A will', held: 'Not held' }] }).parents[0]).includes('held'), false)
  const family = sample(); family.people.find((p: any) => p.lines?.length).lines[0].text = 'Lived on the street, see p400 for more.'
  await assert.rejects(pack({ family, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out: path.join(box, 'noted') }), /a person’s number, "p400"/)
})
test('a census page is titled with its own year', () => {
  const titles = (ids: string[], year: number, more = {}) => censusTitles(ids.map((id) => ({ id, ...more })), year).map(([, t]: [unknown, string]) => t)
  assert.deepEqual(titles(['x-census-1830-a', 'x-census-1830-b', 'x-census-1840-a', 'x-census-1840-b'], 1830), ['The 1830 census', 'The 1830 census, the next page', 'The 1840 census', 'The 1840 census, the next page'])
  assert.deepEqual(titles(['x-people-page'], 1790), ['The 1790 census']); assert.deepEqual(titles(['x-census-1850-a'], 1850, { year: 1860 }), ['The 1860 census'])
})
test('the family’s own portrait stays first, and a found picture of a couple replaces their cut-outs', async () => {
  const person = (id: string, photo: object) => ({ id, name: { short: id }, photo })
  const people = [
    person('a', { file: 'a.jpg', caption: 'Holding a red umbrella', label: 'Probably', more: [] }),
    person('b', { file: 'b.jpg', caption: 'Left out of the frame', together: 'tandem.jpg', label: 'Probably' }),
    person('c', { file: 'c.jpg', caption: 'Left out of the frame', together: 'tandem.jpg', label: 'Probably' }),
  ]
  const item = (id: string, who: string[], caption: string) => ({ id, kind: 'Photo', people: who, caption, title: id, file: `ready/${id}.jpg`, label: 'Probably' })
  const all = await listPictures(people, { items: [item('ladder', ['a'], 'On a tall ladder. Somebody wrote A on the back.'), item('tandem', ['b', 'c'], 'Both of them, on a tandem')] }, { photos: '/f', finds: '/g' })
  const of = (id: string) => all.filter((x: any) => x.people.includes(id)).map((x: any) => [x.id, !!x.face])
  assert.deepEqual(of('a'), [['face-a', true], ['ladder', false]])
  assert.deepEqual(of('b'), [['tandem', true]])
  assert.deepEqual(of('c'), [['tandem-c', true]])
})

test('a section stays in one place in one life, and a hosted build leaves it out', async () => {
  const family = sample(), who = family.people[5].id
  const section = { id: 'market-day', people: [who], year: 1901, label: 'Probably', title: 'Two names in a ledger', text: 'Both are on one page.', why: 'The ink matches.', missing: '', where: 'this Mac only',
    named: [{ id: 'one', name: 'One', year: 1901, age: '', text: 'On the first line.', says: '“One”', source: 'A ledger', file: 'ready/one.jpg' }] }
  // Most of these records give a number and no names, and some have no page to show.
  const count = { ...section, id: 'count', year: 1902, title: 'Nine people', named: [], why: '', census: { year: 1902, label: 'Probably', text: 'It counted nine.', why: 'Same street.', missing: '', source: 'A ledger', pages: [{ id: 'count-a', file: 'ready/one.jpg' }] } }
  const bare = { ...section, id: 'bare', year: 1903, title: 'One person', named: [{ id: 'two', name: 'Two', year: 1903, age: '', text: '' }], census: null }
  const list = { items: [], sections: [section, count, bare] }
  const go = async (hosted: boolean) => { const out = path.join(box, `section-${hosted}`); await pack({ family, finds: list, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, hosted }); return JSON.parse(readFileSync(path.join(out, 'data/site.json'), 'utf8')) }
  const mac = await go(false), p = mac.people.find((x: any) => x.id === who)
  assert.equal(p.sections[0].named[0].name, 'One')
  assert.deepEqual(p.sections[1].named, []); assert.equal(p.sections[1].census.pages.length, 1)
  assert.equal(p.sections[2].named[0].scan, null)
  assert.ok(!p.pictures.some((x: any) => x.id === 'one'))
  assert.ok(!JSON.stringify(await go(true)).includes('ledger'))
})

test('each page in a section goes by its own mark, and one with no mark stops a hosted build', async () => {
  const family = sample(), who = family.people[5].id
  for (const [n, color] of [['stays', '#a33'], ['goes', '#3a3'], ['stays-too', '#33a']]) await sharp({ create: { width: 300, height: 200, channels: 3, background: color } }).jpeg().toFile(path.join(finds, 'ready', `${n}.jpg`))
  const hash = (n: string) => createHash('sha256').update(readFileSync(path.join(finds, 'ready', `${n}.jpg`))).digest('hex').slice(0, 16)
  const name = (id: string, where?: string) => ({ id, name: `Name ${id}`, year: 1901, age: '', text: `Words about ${id}.`, says: `Quoted from ${id}`, source: 'A ledger', rights: 'Public domain', file: `ready/${id}.jpg`, ...(where ? { where } : {}) })
  const section = (last?: string) => ({ id: 'market-day', people: [who], year: 1901, label: 'Probably', title: 'Names in a ledger', text: 'All on one page.', why: '', missing: '', where: 'hosted too', named: [name('stays', 'this Mac only'), name('goes', 'hosted too')],
    census: { year: 1902, label: 'Probably', text: 'It counted nine.', why: '', missing: '', source: 'A ledger', pages: [{ id: 'stays-too', file: 'ready/stays-too.jpg', ...(last ? { where: last } : {}) }] } })
  const go = async (out: string, hosted: boolean, last?: string) => { await pack({ family, finds: { items: [], sections: [section(last)] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, hosted }); return JSON.parse(readFileSync(path.join(out, 'data/site.json'), 'utf8')).people.find((x: any) => x.id === who).sections[0] }
  const out = path.join(box, 'own-marks'), up = await go(out, true, 'this Mac only'), files = readdirSync(path.join(out, 'img')).join(' ')
  assert.deepEqual(up.named.map((n: any) => [n.name, n.text, !!n.scan]), [['Name stays', 'Words about stays.', false], ['Name goes', 'Words about goes.', true]], 'the words stay')
  assert.deepEqual([up.census.text, up.census.pages.length], ['It counted nine.', 0])
  assert.ok(files.includes(hash('goes')) && !files.includes(hash('stays')) && !files.includes(hash('stays-too')))
  assert.ok(!readFileSync(path.join(out, 'data/site.json'), 'utf8').includes('Quoted from stays'))
  await assert.rejects(go(out, true), /don't say whether they may go up: stays-too/); assert.ok(existsSync(path.join(out, 'data/site.json')), 'and the old one stays')
  const mac = await go(path.join(box, 'own-marks-mac'), false); assert.ok(mac.named.every((n: any) => n.scan) && mac.census.pages.length === 1, 'this Mac shows them all')
})

test('an original that’s only shown covered stops any build it gets into', async () => {
  const family = sample(), from = path.join(finds, 'ready', 'goes.jpg'), dirs = { photos: path.join(samples, 'pictures'), finds }, out = path.join(box, 'never')
  const item = { id: 'card', kind: 'Record', people: [family.people[5].id], title: 'A card', caption: 'A card.', label: 'On record', source: 'A box', rights: 'Public domain', file: 'ready/goes.jpg', where: 'hosted too' }
  const go = (hosted: boolean, more = {}) => pack({ family, finds: { items: [item] }, title: 'T', dirs, dist, out, hosted, never: [from], ...more })
  for (const hosted of [true, false]) await assert.rejects(go(hosted), /never be shown/)
  // Nor inside one of the parts, where files are copied as they are.
  const flight = path.join(box, 'a-part'); mkdirSync(flight); writeFileSync(path.join(flight, 'flight.js'), ''); writeFileSync(path.join(flight, 'hosted-ok'), ''); cpSync(from, path.join(flight, 'x.jpg'))
  await assert.rejects(go(true, { finds: null, parts: { flight, landing: null } }), /never be shown.*x\.jpg/)
  await go(true, { finds: null })
})

test('each file needs its own yes to go online: a held face, a page with a hold and an unmarked photo stay home', async () => {
  const photos = path.join(box, 'held-photos'); mkdirSync(photos, { recursive: true }); const family = sample(), [a, b] = [family.people[2], family.people[3]], up = 'hosted too', rights = 'Public domain'
  const draw = (name: string, color: string, w = 500, h = 500) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).jpeg().toFile(path.join(photos, name))
  await Promise.all([draw('held-face.jpg', '#123456'), draw('tall-face.jpg', '#234567', 400, 700), draw('open-face.jpg', '#345678'), draw('extra.jpg', '#456789'), draw('extra-yes.jpg', '#56789a')])
  for (const p of [...family.people, ...(family.relatives ?? [])]) p.photo = null
  const has = async (out: string, file: string) => { const h = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 16); return all(out).some((f) => path.basename(f).startsWith(h)) }, dirs = { photos, finds }, at = (n: string) => path.join(photos, n), go = (o: any) => make({ family, dirs, hosted: true, ...o }), of = (site: any, id: string) => [...site.people, ...site.relatives].find((p: any) => p.id === id).pictures
  // A couple's picture may go up, and one of the two small faces it takes the place of may not. The square one, and one that gets cut square first.
  const couple = { items: [item('one', { people: [a.id, b.id], where: up })] }
  for (const file of ['held-face.jpg', 'tall-face.jpg']) {
    a.photo = { file, caption: '', where: 'this Mac only' }; b.photo = { file: 'open-face.jpg', caption: '', where: up }
    const { out, site } = await go({ finds: couple }); assert.equal(await has(out, at(file)), false, file); assert.equal(of(site, a.id)[0].face, null); assert.ok(of(site, b.id)[0].face.length); assert.ok(await has(out, at('open-face.jpg')))
    assert.ok(of((await go({ finds: couple, hosted: false })).site, a.id)[0].face.length, 'on this Mac it’s still their face')
  }
  // A picture that's held keeps standing in for the small copies of it, so holding one never lets another out.
  a.photo.where = up; a.photo.file = 'held-face.jpg'; const kept = await go({ finds: { items: [item('one', { people: [a.id, b.id], where: 'this Mac only' })] } }); assert.deepEqual([of(kept.site, a.id), of(kept.site, b.id)], [[], []])
  // A hold beside a yes is still a hold, on a page in a section, on a find and on a family photo, even an empty one.
  a.photo = b.photo = null; const page = (id: string, extra = {}) => ({ id, name: id, year: 1901, text: 'A line.', file: `ready/${id}.jpg`, where: up, rights, ...extra })
  const section = { id: 's', people: [a.id], year: 1901, label: 'Probably', title: 'Two pages', text: '', where: up, named: [page('one'), page('two', { hosting: 'Ask first' })], census: { year: 1900, text: '', label: 'Probably', rights, pages: [page('three', { hosting: '' })] } }
  const held = await go({ finds: { items: [], sections: [section] } }), s = [...held.site.people, ...held.site.relatives].find((p: any) => p.id === a.id).sections[0]
  assert.deepEqual([!!s.named[0].scan, s.named[1].scan, s.census.pages], [true, null, []]); for (const [n, yes] of [['one', true], ['two', false], ['three', false]] as const) assert.equal(await has(held.out, path.join(finds, `ready/${n}.jpg`)), yes, n)
  // An extra photo doesn't take its yes from the first one.
  a.photo = { file: 'open-face.jpg', caption: '', where: up, more: [{ file: 'extra.jpg', caption: 'No mark' }, { file: 'extra-yes.jpg', caption: 'Marked', where: up }] }; b.photo = { file: 'held-face.jpg', caption: '', where: up, hosting: 'Ask first' }
  const extra = await go({}); assert.deepEqual([of(extra.site, a.id).map((x: any) => x.caption), of(extra.site, b.id)], [['', 'Marked'], []]); assert.equal(await has(extra.out, at('extra.jpg')), false); assert.ok(await has(extra.out, at('extra-yes.jpg')))
  // The list the last check uses comes straight from the files, and that check finds a held one whatever put it there.
  assert.deepEqual(heldFiles(family.people, { items: [item('two', { where: up, hosting: '' })], sections: [section] }, dirs).map((f: string) => path.basename(f)).sort(), ['extra.jpg', 'held-face.jpg', 'three.jpg', 'two.jpg'])
  const src = await sharp(at('extra.jpg')).png().toBuffer(), sneaked = path.join(extra.out, 'img', `${createHash('sha256').update(src).digest('hex').slice(0, 16)}-500.webp`); writeFileSync(sneaked, 'x')
  assert.ok(verify(extra.out, { everyone: [...family.people, ...(family.relatives ?? [])], macOnly: [src] }).some((x: string) => /marked this Mac only is in the hosted build/.test(x)))
})
test('every face in the stills is the one the site itself shows', async () => {
  // Each of these changes whose picture comes first on the site: a found photo that's the family file's own again, a couple's photo in place of
  // two cut-outs, a found face that stays on this Mac, and a picture with a rule against cutting it.
  const photo = (file: string, extra = {}) => ({ file, kind: 'Photo', label: 'On record', where: 'hosted too', ...extra }), folder = path.join(box, 'whose')
  mkdirSync(folder, { recursive: true }); for (const [n, g] of [['a', '#111'], ['b', '#777'], ['c', '#ccc']]) await sharp({ create: { width: 400, height: 400, channels: 3, background: g } }).composite([{ input: Buffer.from(`<svg width="400" height="400"><circle cx="${n === 'a' ? 90 : 300}" cy="${n === 'c' ? 90 : 300}" r="80" fill="#e93"/></svg>`) }]).png().toFile(path.join(folder, `${n}.png`))
  for (const n of ['a', 'b', 'c']) writeFileSync(path.join(finds, `ready/${n}.png`), readFileSync(path.join(folder, `${n}.png`)))
  const base = sample(), [a, b, c, d] = base.people.map((p: any) => p.id), up = { where: 'hosted too' }
  const family = { ...base, people: base.people.map((p: any) => ({ ...p, pages: undefined, photo: p.id === a ? photo('a.png') : p.id === b ? photo('b.png') : p.id === c ? photo('c.png') : undefined })), relatives: [] }
  const found = (id: string, file: string, people: string[], extra = {}) => ({ ...item(id, { ...up, people }), file: `ready/${file}`, face: undefined, ...extra })
  const items = [found('again', 'a.png', [a]), found('later', 'one.jpg', [a], { face: 'ready/one.jpg' }), found('pair', 'two.jpg', [b, c]), found('home', 'three.jpg', [d], { face: 'ready/three.jpg', where: 'this Mac only' }), found('ruled', 'one.jpg', [d], { face: 'ready/one.jpg' }), found('last', 'two.jpg', [d], { face: 'ready/two.jpg' })]
  const chosen = { finds: { items }, dirs: { photos: folder, finds }, off: [], uncut: ['ruled'], portraits: [], crops: {} }
  const faces = (site: any) => Object.fromEntries(site.people.map((p: any) => { const x = p.pictures.find((y: any) => y.face); return [p.id, x ? [x.id, x.face.map((s: any) => s.src)] : null] }))
  const small = await make({ ...chosen, family, mapOnly: true }), whole = await make({ ...chosen, family, hosted: true })
  assert.deepEqual(faces(small.site), faces(whole.site)); assert.deepEqual([a, b, c, d].map((id) => faces(small.site)[id]?.[0]), ['later', 'pair', `pair-${c}`, 'last'])
  assert.equal(new Set(small.site.people.flatMap((p: any) => p.pictures.map((x: any) => x.id))).size, 4, 'and no other picture')
  assert.deepEqual(await otherFaces(small.out, family.people, chosen), [d], 'this Mac shows another face for them, so it stops')
  const both = { ...chosen, finds: { items: items.filter((x) => x.id !== 'home') } }; assert.deepEqual(await otherFaces(small.out, family.people, both), [])
  assert.deepEqual(await otherFaces(small.out, family.people, { ...both, finds: { items: both.finds.items.filter((x) => x.id !== 'later') } }), [a], 'an older face stops it before a browser opens')
  // The made-up family that's in the repo, everybody in it.
  const read = JSON.parse(readFileSync(path.join(samples, 'finds.json'), 'utf8')), merrow = { finds: read, dirs: { photos: path.join(samples, 'pictures'), finds: samples } }
  assert.deepEqual(faces((await make({ ...merrow, mapOnly: true })).site), faces((await make({ ...merrow, hosted: true })).site))
})
test('a phone on its side is weighed with a phone’s map and its own still', () => {
  const at = mkdtempSync(path.join(box, 'side-')), big = (n: string, kb: number) => writeFileSync(path.join(at, n), Buffer.alloc(kb * 1024))
  big('tall.webp', 100); big('wide.webp', 900); big('desk.webp', 900); big('map.bin', 50); big('big.bin', 3000)
  writeFileSync(path.join(at, 'index.html'), listFirst('<!doctype html><script type="module" src="x.js"></script>', { family: 'f.json', stills: [['tall', 'phone'], ['wide', 'side'], ['desk', 'computer']].map(([n, who]) => ({ src: `${n}.webp`, who, media: n })), flight: '.', sets: { phone: ['map.bin'], computer: ['big.bin'] } })); writeFileSync(path.join(at, 'x.js'), ''); writeFileSync(path.join(at, 'f.json'), '{}')
  const of = (who: string) => weigh(at, who).files.map((f: any) => path.basename(f[0])).filter((f: string) => /webp|bin/.test(f)).sort()
  assert.deepEqual([of('phone'), of('phone on its side'), of('computer')], [['map.bin', 'tall.webp'], ['map.bin', 'wide.webp'], ['big.bin', 'desk.webp']])
  assert.match(tooHeavy(at).join(), /first visit on a phone on its side is 95\d KB/); assert.ok(!/on a phone is|computer/.test(tooHeavy(at).join()))
})
test('a new release is noticed by its code or its family file', () => {
  const page = '<script type="module" src="./assets/a1.js"></script><link href="data/first-11.json" data-family>'
  assert.equal(isNewer(['./assets/a1.js', 'data/first-11.json'], page), false); assert.equal(isNewer(['./assets/a1.js', 'data/first-10.json'], page), true); assert.equal(isNewer(['./assets/a0.js', 'data/first-11.json'], page), true)
  assert.equal(isNewer(['./assets/a1.js'], ''), false, 'no answer isn’t news'); assert.equal(isNewer([], page), false)
})
test('looking for a newer release never leaves a page waiting', async () => {
  const g = globalThis as any, kept = ['document', 'location', 'sessionStorage', 'fetch'].map((k) => [k, Object.getOwnPropertyDescriptor(g, k)] as const), put = (k: string, value: unknown) => Object.defineProperty(g, k, { value, configurable: true, writable: true })
  let loads = 0, asks = 0, signal: AbortSignal | undefined
  try {
    put('document', { querySelector: (q: string) => ({ getAttribute: () => (/script/.test(q) ? './assets/a0.js' : 'data/first-10.json') }) }); put('location', { pathname: '/', reload: () => { loads++ } })
    put('fetch', async (_: string, o: RequestInit) => { signal = o.signal ?? undefined; return { ok: true, text: async () => { throw new TypeError('the connection dropped') } } })
    assert.equal(await renew(), false, 'an answer that breaks off halfway is no news'); assert.ok(signal, 'and there is one time limit on asking and reading')
    put('fetch', async () => { throw new TypeError('offline') }); assert.equal(await renew(), false); await tryAgain(() => { asks++ }); assert.deepEqual([asks, loads], [1, 0], 'with no news, Try Again asks again')
    put('fetch', async () => ({ ok: true, text: async () => '<script src="./assets/a1.js"></script>' })); put('sessionStorage', { getItem: () => { throw new Error('blocked') } })
    assert.equal(await renew(), false, 'it can’t note that it did, so it doesn’t go around by itself'); assert.equal(loads, 0); await tryAgain(() => { asks++ }); assert.deepEqual([asks, loads], [1, 1], 'and Try Again loads the page')
    put('fetch', async () => { throw new TypeError('offline') }); await tryAgain(() => { asks++ }); assert.deepEqual([asks, loads], [2, 1], 'but never with no connection to load it with')
  } finally { for (const [k, d] of kept) if (d) Object.defineProperty(g, k, d); else delete g[k] }
})
test('a picture marked to go up whose rights aren’t settled stops a hosted build', async () => {
  const go = (rights: string | undefined, hosted = true) => make({ finds: { items: [item('one', { where: 'hosted too', rights })] }, hosted })
  for (const r of ['Unclear', 'Not checked, so keep it on this Mac', 'Printed in 1931. Not checked for a renewed copyright', 'The photographer owns it. Keep it on this Mac', 'Not stated. The state holds the record', 'Unclear. Ada chose to show it on the private site', undefined]) {
    await assert.rejects(go(r), /rights aren't settled:\n- one: /, r)
  }
  assert.equal((await go('Unclear', false)).site.hosted, false, 'this Mac can still show it')
  for (const r of ['Public domain: a US government record', 'No known restrictions', "The family's", 'Out of copyright: printed in 1899', 'CC BY-NC-ND 4.0: free with credit', "Made before 1931, so out of copyright. We don't know who owns the original", 'The photographer owns it. Ada chose to show it on the private site.']) assert.equal(unsettled(r), false, r)
  const section = { id: 's', people: ['p2'], year: 1901, label: 'Probably', title: 'A page', text: '', where: 'hosted too', census: null, named: [{ id: 'two', name: 'Two', year: 1901, file: 'ready/two.jpg', where: 'hosted too', rights: 'Unclear' }] }
  await assert.rejects(make({ finds: { items: [], sections: [section] }, hosted: true }), /two: Unclear/)
})

test('a note about size becomes a limit, and never reaches the page', () => {
  assert.deepEqual(sizeNote('The date is a guess. The scan is small, so show it no wider than about 1,300 pixels.'), { max: 1300, missing: 'The date is a guess.' })
  assert.deepEqual(sizeNote('It is a stamp, so show it small.'), { max: null, missing: '' })
  assert.deepEqual(sizeNote('One column of the card isn\'t shown. It\'s covered with a plain box. Nobody knows the date.'), { max: null, missing: 'Nobody knows the date.', cut: 'One column of the card isn\'t shown. It\'s covered with a plain box.' })
  assert.deepEqual(sizeNote('The other half is torn off.'), { max: null, missing: 'The other half is torn off.' })
})

test('git refuses the real family: names, photos, databases and family files', () => {
  const names = new Map([[fingerprint('Quentin Zebulon Marsh'), 'p777']])
  const check = (f: string, body: string) => checkFiles([f], { names, read: () => Buffer.from(body) })
  assert.equal(check('docs/a.md', 'A plain note.').length, 0)
  assert.match(check('docs/a.md', 'About Quentin Zebulon Marsh')[0], /p777/)
  assert.ok(!check('docs/a.md', 'About Quentin Zebulon Marsh')[0].includes('Quentin'))
  assert.equal(check('docs/quentin-zebulon-marsh.md', 'x').length, 1)
  for (const f of ['a.jpg', 'x/y.png', 'tree.ged', 'tree.rmtree', 'clip.mp4']) assert.equal(check(f, 'x').length, 1, f)
  assert.ok(check('a.json', JSON.stringify({ private: true, people: [] }, null, 1)).length)
  assert.equal(realNames('/nowhere', sample()).size, 0)
})

const get = (url: string, o: http.RequestOptions = {}, body?: string) => new Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }>((ok, no) => { const r = http.request(url, o, (res) => { let s = ''; res.on('data', (c) => (s += c)); res.on('end', () => ok({ status: res.statusCode!, body: s, headers: res.headers })) }); r.on('error', no); r.end(body) })
const root = path.join(box, 'served')
mkdirSync(path.join(root, 'data'), { recursive: true })
writeFileSync(path.join(root, 'index.html'), 'the family page')
writeFileSync(path.join(root, 'data/site.json'), JSON.stringify({ hosted: true, secret: 'family data' }))
writeFileSync(path.join(box, 'outside.txt'), 'outside')

test('the Mac’s server answers this Mac only, and nothing outside its folder', async () => {
  const s = await startServer({ root, port: 0, stay: true })
  try {
    assert.equal((await get(s.url)).body, 'the family page')
    assert.equal((await get(s.url, { headers: { host: 'evil.example' } })).status, 421)
    for (const p of ['../outside.txt', '%2e%2e/outside.txt', '..%2foutside.txt', '.hidden', 'nope']) assert.equal((await get(s.url + p)).status, 404, p)
    assert.match((await get(s.url)).headers['content-security-policy'] as string, /connect-src 'self'/)
    assert.equal((await get(s.url + 'phone', { method: 'POST' })).status, 403)
  } finally { s.close() }
})
test('opening it twice shows the same site, and a port somebody else has is left alone', async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'dewey-open-')); writeFileSync(path.join(root, 'index.html'), 'hello')
  const other = http.createServer((_, r) => r.end('not ours')); await new Promise<void>((ok) => other.listen(0, '127.0.0.1', ok))
  const port = (other.address() as any).port
  const run = () => { const c = spawn(process.execPath, ['server/server.mjs', '--site', root, '--port', String(port), '--stay']); return new Promise<any>((ok) => c.stdout.once('data', (d) => ok({ c, url: String(d).trim() }))) }
  const a = await run(), b = await run()
  try {
    assert.notEqual(a.url, `http://localhost:${port}/`)
    assert.equal(b.url, a.url)
    assert.equal(await (await fetch(a.url)).text(), 'hello')
  } finally { a.c.kill(); b.c.kill(); other.close(); rmSync(root, { recursive: true, force: true }) }
})

test('the server stops when the last window closes, and takes the phone with it', async () => {
  let ended = false
  const s = await startServer({ root, port: 0, grace: 60, onExit: () => (ended = true), lan: () => '127.0.0.1' })
  const phone = await s.startPhone()
  await new Promise<void>((ok) => { const r = http.get(s.url + 'alive', () => setTimeout(() => { r.destroy(); ok() }, 60)); r.on('error', () => {}) })
  await new Promise((ok) => setTimeout(ok, 400))
  assert.equal(ended, true)
  await assert.rejects(get(phone.url))
})
test('data and code arrive squeezed, whole, and never out of date', async () => {
  const { out } = await make(), file = path.join(out, 'data/site.json'), text = readFileSync(file, 'utf8')
  assert.ok(existsSync(`${file}.gz`) && !existsSync(path.join((await make({ hosted: true })).out, 'data/site.json.gz')))
  const s = await startServer({ root: out, port: 0, stay: true })
  try {
    const plain = await fetch(s.url + 'data/site.json', { headers: { 'accept-encoding': 'identity' } }), small = await fetch(s.url + 'data/site.json')
    assert.equal(plain.headers.get('content-encoding'), null); assert.equal(await plain.text(), text)
    assert.equal(small.headers.get('content-encoding'), 'gzip'); assert.equal(await small.text(), text); assert.notEqual(small.headers.get('etag'), plain.headers.get('etag'))
    assert.ok(Number(small.headers.get('content-length')) < text.length / 2)
    // A file corrected by hand is newer than its squeezed copy, so the copy isn't used.
    writeFileSync(file, '{"corrected":true}'); utimesSync(file, new Date(), new Date(Date.now() + 5000))
    assert.equal(await (await fetch(s.url + 'data/site.json')).text(), '{"corrected":true}')
  } finally { s.close() }
})
test('nothing loads on a phone before the password, and a wrong one is slowed down', async () => {
  const s = await startServer({ root, port: 0, stay: true, lan: () => '127.0.0.1' })
  try {
    const { url, password } = await s.startPhone()
    for (const p of ['', 'index.html', 'data/site.json', 'img/x.webp', 'anything']) { const r = await get(url + p); assert.equal(r.status, 401, p); assert.ok(!/family/.test(r.body)) }
    const form = (p: string) => get(url + 'sign-in', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } }, `password=${encodeURIComponent(p)}`)
    const ok = await form(` ${password.toUpperCase().replace(/ /g, '-')} `)
    assert.equal(ok.status, 303)
    const cookie = ok.headers['set-cookie']![0]
    assert.match(cookie, /HttpOnly; SameSite=Strict/)
    const inside = await get(url + 'data/site.json', { headers: { cookie: cookie.split(';')[0] } })
    assert.match(inside.body, /family data/); assert.equal(inside.headers['cache-control'], 'no-store')
    assert.equal((await get(url + 'phone', { headers: { cookie: cookie.split(';')[0], 'x-dewey': '1' } })).status, 404)
    for (let i = 0; i < 8; i++) assert.equal((await form('wrong')).status, 401)
    assert.equal((await form(password)).status, 429)
    s.stopPhone(); await assert.rejects(get(url))
  } finally { s.close() }
})

test('a chapter is on the page of whoever it’s about, with its labels, and never says where a file is on this Mac', async () => {
  const chapters = readChapters(path.join(samples, 'chapters')), { site, r } = await make({ chapters })
  const [c] = site.chapters
  assert.equal(r.chapters, 1); assert.deepEqual(c.about, ['p1', 'p194'], 'one mention isn’t being in the story')
  assert.deepEqual(c.pictures.map((x: any) => [x.id, x.after]), [['page-p1-0', 1]], 'a picture that isn’t in this copy is left out')
  assert.equal(c.paragraphs[0].how[1].url, 'https://example.org/census/1950'); assert.equal(c.paragraphs[0].how[0].url, undefined)
  assert.doesNotMatch(JSON.stringify(site), /\/Users\/|status|"where"/)
  assert.deepEqual((await make()).site.chapters, [], 'and with none finished, nobody’s page says a thing')
})
test('a chapter with something wrong in it stops the build', () => {
  const [c] = readChapters(path.join(samples, 'chapters')), go = (x: any) => packChapters([x], { ids: new Set(['p1', 'p194']), pictures: new Set(), label: (l: string) => { if (l === 'Maybe') throw new Error('not a label'); return l }, warn: () => {} })
  assert.throws(() => go({ ...c, title: 'One thing \u2014 another' }), /em dash/)
  assert.throws(() => go({ ...c, teaser: 'It’s in /Users/somebody/file.jpg' }), /folder on this Mac/)
  assert.throws(() => go({ ...c, slug: 'Not Plain' }), /short name/)
  assert.throws(() => go({ ...c, paragraphs: [{ text: 'x', claims: [{ says: 'x', label: 'Maybe', source: '', people: [] }] }] }), /not a label/)
  assert.deepEqual(go({ ...c, about: ['p194'] })[0].about, ['p194'], 'the file can say whose page it’s on')
})
test('the name’s strip comes from the coast: nearest to 60% sea, or the first free spot with none', () => {
  const sea = [40, 90, 120, 255], land = [230, 215, 175, 255]
  assert.equal(seaIn([...sea, ...land]), .5); assert.equal(seaIn(land), 0); assert.equal(seaIn([0, 0, 0, 0]), 0)
  assert.equal(nearestSea([0, 1, .5, .1]), 2); assert.equal(nearestSea([0, 0, 0]), 0); assert.equal(nearestSea([]), 0)
})
test('the Summary’s own class names start with su-, so an older style with the same name never lands on it', () => {
  const at = path.join(import.meta.dirname, '../app/src/views/summary'), css = readFileSync(path.join(at, 'summary.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  for (const [, c] of css.matchAll(/\.([a-z][a-z-]*)/g)) assert.match(c, /^(su-|dw-|is-|v-summary$)/, c)
  for (const n of ['index.tsx', 'parts.tsx', 'present.tsx']) for (const [, all] of readFileSync(path.join(at, n), 'utf8').matchAll(/class="([^"]+)"/g)) for (const c of all.split(' ')) assert.match(c, /^(su-|dw-|dw$)/, `${n}: ${c}`)
})
test('the first moment is the Overview: the still under everything, and the name drawn in its corner', () => {
  const at = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), page = at('app/index.html'), named = nameFirst(page, 'The Deweys')
  assert.ok(!/bodoni/i.test(page)); assert.ok(page.includes(/const FIRST = '(.+)'/.exec(at('app/src/main.tsx'))![1])); assert.ok(page.indexOf('class="first"') < page.indexOf('id="root"') && page.indexOf('id="root"') < page.indexOf('<script src="./first.js"'))
  assert.ok(/<div class="dw name"[^>]*><span class="dw-case"><svg/.test(named) && named.includes('<path')); assert.equal(nameFirst(page, 'The Merrows'), page); assert.throws(() => nameFirst('<p>', 'The Deweys'), /first moment/)
})
test('there’s no page before the Overview, in the code or its words', () => {
  const src = new URL('../app/', import.meta.url), files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((x) => /\.(tsx?|css|js|html)$/.test(x))
  assert.deepEqual(files.filter((x) => /op-start|start here|everyone we’ve found|first-view/i.test(readFileSync(new URL(x, src), 'utf8'))), [])
})

test('a record’s small picture is close to the row it’s about, and says where that row is on it', async () => {
  const out = mkdtempSync(path.join(os.tmpdir(), 'cut-')); mkdirSync(path.join(out, 'img')); const page = (width: number, height: number) => sharp({ create: { width, height, channels: 3, background: '#eee' } }).png().toBuffer()
  const c = await lineCuts(await page(3500, 900), [0.1, 0.5, 0.1, 0.06], out), last = c.wide.at(-1).w
  assert.ok(last <= 460 && last >= 440, `close enough to read (${last})`)
  assert.ok(Math.abs(c.row[0] + c.row[1] / 2 - 0.5) < 0.02 && c.row[1] > 0.2 && c.row[1] < 0.3, 'the row is in the middle'); assert.ok(c.strip.at(-1).w >= 650 && c.stripRow[1] > 0.2, 'and a phone has a strip of about four lines')
  const low = await lineCuts(await page(3500, 900), [0.1, 0.94, 0.1, 0.06], out); assert.ok(low.row[0] > 0.6 && low.row[0] + low.row[1] <= 1.01, 'or lower down when it’s the last one on the page')
  assert.equal((await lineCuts(await page(2000, 1500), [0.02, 0.1, 0.9, 0.7], out)).row, undefined, 'most of a page has no one row')
  rmSync(out, { recursive: true })
})

test('a record that was already joined shows its own lines, each the full width, and knows whose is whose', async () => {
  const out = mkdtempSync(path.join(box, 'joined-')); mkdirSync(path.join(out, 'img')); const page = await sharp({ create: { width: 1600, height: 600, channels: 3, background: '#777' } }).png().toBuffer()
  const c = await joinLines(page, { across: 800, lines: [{ box: [10, 10, 400, 20] }, { box: [10, 60, 200, 20], who: 'p2' }, { box: [10, 200, 200, 20], who: 'p1' }] }, out)
  assert.equal(c.shape, Math.round(1e6 / 274) / 1000); assert.deepEqual(c.rows, { p2: [0.226, 0.365], p1: [0.635, 0.365] }); assert.equal(c.wide.at(-1).w, 1000)
  assert.deepEqual((await joinLines(page, { across: 1600, lines: [{ box: [0, 0, 800, 80], who: { p1: [0, 0.4], p2: [0.4, 0.6] } }] }, out)).rows, { p1: [0, 0.4], p2: [0.4, 0.6] }, 'two lines whose letters touch stay together')
})

test('a chapter’s title has to be in title case, unless it’s somebody’s own words', () => {
  for (const t of ['The Crossings', 'The Cook at Oakdale', 'The Farms Around Øystad', 'How We Got Here', '1635 and After', 'I was born and raised here', '“I was born and raised here.”']) assert.ok(isTitled(t), t)
  for (const t of ['The crossings', 'The farms around Øystad', 'the Cook', 'Born here']) assert.ok(!isTitled(t), t)
})
