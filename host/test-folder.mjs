// Plants held pictures in a made-up family's copy and checks that check-folder.mjs stops each one. No real data is read.
//   node test-folder.mjs <a folder with sharp installed> [another check-folder.mjs]
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
const [, , REPO, CHECK = path.join(import.meta.dirname, 'check-folder.mjs')] = process.argv
const sharp = createRequire(path.join(REPO, 'package.json'))('sharp'), T = mkdtempSync(path.join(import.meta.dirname, 'test-folder-')), D = path.join(T, 'data'), hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 16)
const put = (f, b) => { mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, b) }, json = (f, x) => put(f, JSON.stringify(x))
// A made-up picture: soft blobs from a seed, so no two look alike and a crop looks different from the whole.
const draw = async (seed, w = 600, h = 800) => { let n = seed * 7919 + 1; const r = () => (n = (n * 48271) % 2147483647) / 2147483647; return sharp(Buffer.from(Array.from({ length: 12 * 16 * 3 }, () => Math.floor(r() * 256))), { raw: { width: 12, height: 16, channels: 3 } }).resize(w, h, { fit: 'fill', kernel: 'cubic' }).jpeg().toBuffer() }
const square = async (b) => { const { width: w, height: h } = await sharp(b).metadata(), s = Math.min(w, h); return w === h ? b : sharp(await sharp(b).rotate().toBuffer()).extract({ left: Math.round((w - s) / 2), top: Math.round((h - s) * 0.42), width: s, height: s }).png().toBuffer() }
const P = {}; for (const [i, k] of ['couple', 'face1', 'face2', 'full2', 'face3', 'page1', 'page2', 'page3', 'loose', 'more1', 'more2', 'more3'].entries()) P[k] = await draw(i + 1)
for (const k of ['couple', 'page1', 'page2', 'page3', 'loose']) put(path.join(D, 'finds/ready', `${k}.jpg`), P[k])
for (const k of ['face1', 'face2', 'full2', 'face3', 'more1', 'more2', 'more3']) put(path.join(D, 'family/photos', `${k}.jpg`), P[k])
const yes = 'hosted too', no = 'this Mac only'
json(path.join(D, 'finds/finds.json'), { items: [{ id: 'made-couple', kind: 'Photo', people: ['p1', 'p2'], file: 'ready/couple.jpg', where: yes }, { id: 'made-loose', kind: 'Photo', people: ['p3'], file: 'ready/loose.jpg' }], sections: [{ id: 'made-part', people: ['p1'], where: yes, named: [{ id: 'made-page-1', file: 'ready/page1.jpg', where: yes }], census: { pages: [{ id: 'made-page-2', file: 'ready/page2.jpg', where: yes, hosting: 'Ask first' }, { id: 'made-page-3', file: 'ready/page3.jpg', where: no }] } }] })
json(path.join(D, 'family/family.json'), { people: [{ id: 'p1', photo: { file: 'photos/face1.jpg', where: yes, more: [{ file: 'photos/more1.jpg' }, { file: 'photos/more2.jpg', where: yes, hosting: '' }, { file: 'photos/more3.jpg', where: yes }] } }, { id: 'p2', photo: { file: 'photos/face2.jpg', full: 'photos/full2.jpg', where: no } }, { id: 'p3', photo: { file: 'photos/face3.jpg', where: yes, hosting: 'Ask first' } }] })
json(path.join(D, 'finds/whole-pages.json'), { items: [] }); json(path.join(D, 'site-content/held-back.json'), { held: [] })

const run = async (name, wants, plant) => {
  const S = path.join(T, 'site'), home = path.join(T, 'home'); for (const d of [S, home]) rmSync(d, { recursive: true, force: true }); mkdirSync(path.join(S, 'parts'), { recursive: true }); mkdirSync(path.join(home, '.config/dewey-ancestry'), { recursive: true })
  const img = async (b, w = 400, as = hash(b)) => { const src = `img/${as}-${w}.webp`; put(path.join(S, src), await sharp(b).resize({ width: w }).webp({ quality: 80 }).toBuffer()); return [{ w, src }] }
  const face = async (b, as) => { const s = await square(b); return img(s, 120, as ?? hash(s)) }
  const a = { id: 'p1', pictures: [{ id: 'made-couple', sizes: await img(P.couple), face: await face(P.face1) }], sections: [{ id: 'made-part', named: [{ scan: { id: 'made-page-1', sizes: await img(P.page1) } }], census: { pages: [] } }] }, b = { id: 'p2', pictures: [{ id: 'made-couple-p2', sizes: await img(P.couple), face: null }], sections: [] }
  put(path.join(S, 'index.html'), '<!doctype html><html data-hosted lang="en"><title>x</title>')
  await plant?.({ a, b, img, face, S }); json(path.join(S, 'data/site.json'), { hosted: true, people: [a, b], relatives: [] })
  const r = spawnSync(process.execPath, [CHECK, S, D, REPO], { encoding: 'utf8', env: { ...process.env, HOME: home } }), stopped = r.status !== 0, why = (r.stdout + r.stderr).split('\n').filter((l) => /WRONG|Error/.test(l))
  const good = stopped === wants && !/Error/.test(why.join()); console.log(good ? 'pass' : 'FAIL', name, wants ? (stopped ? '' : '(it went through)') : why.join(' | ').slice(0, 300)); if (process.env.WHY) for (const w of why) console.log('      ', w); return good
}
const all = [
  await run('a clean copy goes through', false),
  await run('the round face of somebody whose photo stays home, beside a cleared photo of the couple', true, async ({ b, face }) => { b.pictures[0].face = await face(P.face2) }),
  await run('the same face under a name that isn’t its own', true, async ({ b, face }) => { b.pictures[0].face = await face(P.face2, '0123456789abcdef') }),
  await run('the whole photo behind a held face', true, async ({ img }) => { await img(P.full2) }),
  await run('a family photo with a note to hold it, by its id alone', true, async ({ a, img }) => { a.pictures.push({ id: 'face-p3', sizes: await img(P.couple), face: null }) }),
  await run('another photo of somebody with no mark of its own, beside a cleared one', true, async ({ a, img }) => { a.pictures.push({ id: 'more-p1-0', sizes: await img(P.more1), face: null }) }),
  await run('another photo with an empty note to hold it', true, async ({ a, img }) => { a.pictures.push({ id: 'more-p1-1', sizes: await img(P.more2), face: null }) }),
  await run('another photo with its own yes goes through', false, async ({ a, img }) => { a.pictures.push({ id: 'more-p1-2', sizes: await img(P.more3), face: null }) }),
  await run('a section’s page with a note to hold it', true, async ({ a, img }) => { a.sections[0].census.pages.push({ id: 'made-page-2', sizes: await img(P.page2) }) }),
  await run('the same page, as a loose file nothing names', true, async ({ img }) => { await img(P.page2, 400, 'fedcba9876543210') }),
  await run('a section’s page marked for this Mac only', true, async ({ a, img }) => { a.sections[0].census.pages.push({ id: 'made-page-3', sizes: await img(P.page3) }) }),
  await run('a find with no mark', true, async ({ a, img }) => { a.pictures.push({ id: 'made-loose', sizes: await img(P.loose), face: null }) }),
  await run('a page with no mark that it’s hosted, so nothing would watch for a sign-out', true, async ({ S }) => { put(path.join(S, 'index.html'), '<!doctype html><html lang="en"><title>data-hosted</title>') }),
  await run('a picture nothing in the lists knows', true, async ({ a, img }) => { a.pictures.push({ id: 'made-stranger', sizes: await img(await draw(99)), face: null }) }),
]
rmSync(T, { recursive: true, force: true }); const bad = all.filter((x) => !x).length; console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0)
