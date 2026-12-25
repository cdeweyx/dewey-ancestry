import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
// @ts-expect-error plain scripts
import { alike, checkCuts, cutParts, partsOf, sourcesOf, WIDEST } from '../tools/site/cuts.mjs'
// @ts-expect-error plain scripts
import { pack } from '../tools/site/pack.mjs'

const box = mkdtempSync(path.join(os.tmpdir(), 'cuts-')); after(() => rmSync(box, { recursive: true, force: true }))
/** A made-up page of writing: lines of strokes, different for each seed. */
const page = async (name: string, seed: number, width = 3000, height = 2000) => {
  let n = seed; const next = () => (n = (n * 48271) % 2147483647) / 2147483647, file = path.join(box, name)
  const ink = Array.from({ length: 900 }, () => { const x = next() * width, y = Math.floor(next() * 40) * (height / 40) + 20; return `<path d="M${x} ${y}l${10 + next() * 60} ${next() * 30 - 15}" stroke="#222" stroke-width="${3 + next() * 5}"/>` }).join('')
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="#ddd5c0"/>${ink}</svg>`)).jpeg({ quality: 92 }).toFile(file); return file
}
const [open, other, held, whole] = [await page('open.jpg', 7), await page('other.jpg', 11), await page('held.jpg', 13), await page('whole.jpg', 17)]
const look = [0.1, 0.2, 0.5, 0.2], phone = [[0.1, 0.2, 0.3, 0.1], [0.5, 0.5, 0.3, 0.1]], small = [0.2, 0.1, 0.4]
const list = (moments: object[]) => ({ moments })
const sources = new Map([['open', { file: open, whole: false }], ['other', { file: other, whole: false }], ['whole', { file: whole, whole: true }], ['trimmed', { file: other, whole: false, trim: true }]])
let made = 0
/** One view's files in a finished copy, cut. */
const cut = async (moments: object[], from = sources) => {
  const out = path.join(box, `out-${made++}`), folder = 'parts/view_story-0000000000/'; mkdirSync(path.join(out, folder), { recursive: true }); writeFileSync(path.join(out, folder, 'moments.json'), JSON.stringify(list(moments)))
  const views = await cutParts({ out, views: { story: folder }, sources: from }), dir = path.join(out, views.story), file = path.join(dir, 'moments.json')
  return { out, views, dir, file, moments: JSON.parse(readFileSync(file, 'utf8')).moments, files: existsSync(path.join(dir, 'cuts')) ? readdirSync(path.join(dir, 'cuts')) : [], check: (more = {}) => checkCuts({ out, views, sources: from, ...more }) }
}

test('each part a view shows is a file of its own, sharp enough and no bigger than its ink', async () => {
  const c = await cut([{ id: 'a', picture: 'open', look, phone, small }]), cuts = c.moments[0].cuts
  assert.deepEqual(cuts.map((x: any) => [x.use, x.w, x.h]), [['look', 1500, 400], ['phone', 900, 200], ['phone', 900, 200], ['small', 1038, 800]])
  for (const x of cuts) { const { width, format } = await sharp(path.join(c.dir, x.sizes[0].src)).metadata(); assert.equal(width, Math.min(x.w, WIDEST[x.use])); assert.equal(format, 'webp') }
  assert.equal(c.files.length, 4); assert.notEqual(c.views.story, 'parts/view_story-0000000000/', 'a kept copy of the old folder isn’t used'); assert.deepEqual(await c.check(), [])
})
test('only a picture in this copy is cut, and never one that’s shown whole, trimmed or under a rule', async () => {
  const c = await cut([{ id: 'a', picture: 'held', look, phone, small }, { id: 'b', picture: 'whole', look, small }, { id: 'c', picture: 'open', look, phone, small, show: 'words' }, { id: 'd', picture: 'open', look, small, show: 'strip' }, { id: 'e', picture: 'trimmed', look }, { id: 'f', picture: null, look }, { id: 'g', picture: 'open' }])
  assert.ok(c.moments.every((m: any) => !m.cuts?.length)); assert.deepEqual(c.files, []); assert.deepEqual(await c.check(), [])
  assert.deepEqual(partsOf({ look, phone, small, show: 'strip' }, 4).map(([use]: any) => use), ['small'], 'a strip gets its small picture and nothing else')
  assert.deepEqual([...sourcesOf({ ready: [{ id: 'open' }], pictures: [{ id: 'open', from: open }, { id: 'held', from: held }], inSections: [] }).keys()], ['open'], 'a held picture is no source')
})
test('a picture with a rule about how it’s shown is never cut, and asking stops the build', async () => {
  const ruled = sourcesOf({ ready: [{ id: 'open' }], pictures: [{ id: 'open', from: open }], inSections: [], uncut: ['open', 'elsewhere'] })
  for (const part of [{ look }, { phone }, { small }]) await assert.rejects(cut([{ id: 'a', picture: 'open', ...part }], ruled), /a rule against it/)
  assert.deepEqual((await cut([{ id: 'a', picture: 'open' }], ruled)).files, [])
  const c = await cut([{ id: 'a', picture: 'open', look }]); assert.match((await checkCuts({ out: c.out, views: c.views, sources: ruled })).join(), /only be shown whole/)
})
test('a part that runs off its picture stops the build', async () => { await assert.rejects(cut([{ id: 'a', picture: 'open', look: [0.8, 0, 0.5, 0.2] }]), /isn't inside its picture/) })
test('the check knows a cut by its ink, not its name', async () => {
  const c = await cut([{ id: 'a', picture: 'open', look, phone }]), at = path.join(c.dir, c.moments[0].cuts[0].sizes[0].src), right = readFileSync(at), kept = readFileSync(c.file, 'utf8')
  const put = async (file: string, top: number) => writeFileSync(at, await sharp(file).extract({ left: 300, top, width: 1500, height: 400 }).webp().toBuffer()), change = (f: (m: any) => void) => { const doc = JSON.parse(kept); f(doc.moments[0]); writeFileSync(c.file, JSON.stringify(doc)) }
  await put(held, 400); assert.match((await c.check()).join(), /doesn't show the part/, 'a held page under a cleared strip’s name')
  await put(open, 440); assert.match((await c.check()).join(), /doesn't show the part/, 'the lines under the ones it asked for')
  writeFileSync(at, right); assert.deepEqual(await c.check(), [])
  writeFileSync(path.join(c.dir, 'cuts/extra.webp'), right); assert.match((await c.check()).join(), /nobody uses/); rmSync(path.join(c.dir, 'cuts/extra.webp'))
  rmSync(at); assert.match((await c.check()).join(), /isn't there/); writeFileSync(at, right)
  change((m) => { m.cuts[0].at = [0.1, 0.3, 0.5, 0.2] }); assert.match((await c.check()).join(), /nothing asks for/)
  change((m) => { m.picture = 'held' }); assert.match((await c.check()).join(), /isn't in this copy/)
  change((m) => { m.picture = 'whole' }); assert.match((await c.check()).join(), /only be shown whole/)
  writeFileSync(c.file, kept); assert.match((await c.check({ held: [open] })).join(), /stays on this Mac/)
  const twin = path.join(box, 'twin.jpg'); cpSync(open, twin); assert.match((await c.check({ held: [twin] })).join(), /stays on this Mac/, 'the same page under another name')
})
test('blank paper is only like blank paper of its own shade', () => { const flat = (n: number) => Buffer.alloc(100, n); assert.equal(alike(flat(200), flat(202)), 1); assert.equal(alike(flat(200), flat(90)), 0) })

test('a hosted copy has the cleared strip and nothing of the held one', async () => {
  const samples = path.resolve(import.meta.dirname, '../samples'), finds = path.join(box, 'finds'), dist = path.join(box, 'dist'), parts = path.join(box, 'parts'); for (const d of [path.join(finds, 'ready'), dist, path.join(parts, 'timeline')]) mkdirSync(d, { recursive: true })
  cpSync(open, path.join(finds, 'ready/open.jpg')); cpSync(held, path.join(finds, 'ready/held.jpg')); writeFileSync(path.join(dist, 'index.html'), '<!doctype html><html lang="en"><title>x</title><script type="module" src="./a.js"></script>'); writeFileSync(path.join(dist, 'a.js'), '1')
  writeFileSync(path.join(parts, 'timeline/moments.json'), JSON.stringify(list([{ id: 'a', picture: 'open', look }, { id: 'b', picture: 'held', look }]))); writeFileSync(path.join(parts, 'timeline/hosted-ok'), '')
  const item = (id: string, more = {}) => ({ id, file: `ready/${id}.jpg`, kind: 'Record', people: ['p2'], title: id, caption: '', label: 'On record', rights: 'Public domain', ...more })
  const go = async (hosted: boolean) => {
    const out = path.join(box, `site-${hosted}`); await pack({ family: JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8')), finds: { items: [item('open', { where: 'hosted too' }), item('held', { where: 'this Mac only' })] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, hosted, parts: { views: parts } })
    const dir = path.join(out, 'parts', readdirSync(path.join(out, 'parts')).find((n) => n.startsWith('view_timeline'))!); return { cuts: readdirSync(path.join(dir, 'cuts')).length, moments: JSON.parse(readFileSync(path.join(dir, 'moments.json'), 'utf8')).moments.map((m: any) => !!m.cuts) }
  }
  assert.deepEqual(await go(false), { cuts: 2, moments: [true, true] }); assert.deepEqual(await go(true), { cuts: 1, moments: [true, false] })
})
