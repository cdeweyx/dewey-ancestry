// Makes the whole pages behind the records, for the Artifacts view, into parts/views/artifacts in the data folder.
//   node tools/artifacts/whole-pages.mjs --look <folder>   copies to look at first, one file a page, and what each is for
//   node tools/artifacts/whole-pages.mjs                   the real ones, only for pages somebody has looked at and passed
// A page goes in when finds/whole-pages.json says it's ready, its picture may go in the hosted copy, and its id is in
// parts/views/artifacts-passed.json, which is written by hand after looking. Nothing from 1950 on goes in, since somebody on it may
// be living (app/src/views/artifacts/private.ts). It prints ids and sizes only.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import sharp from 'sharp'
import { DATA } from '../site/data-folder.mjs'
import { wholeIsOpen } from '../../app/src/views/artifacts/private.ts'

sharp.concurrency(2)
const read = (f) => JSON.parse(readFileSync(f, 'utf8')), F = path.join(DATA, 'finds')
const finds = new Map(read(path.join(F, 'finds.json')).items.map((x) => [x.id, x]))
const PASSED = path.join(DATA, 'parts/views/artifacts-passed.json')
const list = read(path.join(F, 'whole-pages.json')).items.filter((x) => {
  const y = finds.get(x.id)
  return wholeIsOpen(y?.year) && x.status === 'ready' && !x.alreadyWhole && y?.where === 'hosted too' && !y.hosting && !x.hosting && !/on this Mac/i.test(x.rights ?? '')
})
const lookAt = process.argv.includes('--look') ? process.argv[process.argv.indexOf('--look') + 1] : null
/** The page the picture was cut from is the one most of its lines are on. */
const pageOf = (x) => x.pages[(x.lines[0]?.page ?? 1) - 1]

const gray = async (s, w, h) => s.removeAlpha().greyscale().resize(w, h, { fit: 'fill' }).blur(0.6).raw().toBuffer()
/** How alike two small gray pictures are where one lies on the other, from 0 to 1. Brighter or stronger ink doesn't matter. */
function alike(a, n, m, b, bw, x, y) {
  let sa = 0, sb = 0, aa = 0, bb = 0, ab = 0
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = a[j * n + i], q = b[(y + j) * bw + x + i]; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q }
  const c = n * m, va = aa - sa * sa / c, vb = bb - sb * sb / c
  return va > 0 && vb > 0 ? (ab - sa * sb / c) / Math.sqrt(va * vb) : 0
}
/** Where on the page the picture was cut from, 0 to 1. The list's boxes are close and not exact, so it looks around each one, first roughly, then finely. */
async function whereIs(page, near, shown) {
  const pic = await sharp(shown).rotate().toBuffer({ resolveWithObject: true }), shape = pic.info.width / pic.info.height
  let best = { score: 0, box: null }
  const tall = page.height / page.width
  const look = async (area, widths, at, slack) => {
    const n = Math.round(Math.sqrt(area * shape)), m = Math.round(n / shape), a = await gray(sharp(pic.data), n, m), from = { ...best }
    for (const f of widths) {
      const w = Math.round(n / f), h = Math.round(w * tall); if (w < n || h < m) continue
      const b = await gray(sharp(page.data), w, h)
      const [mx, my] = at, sx = slack[0] * w, sy = slack[1] * h
      const x0 = Math.max(0, Math.round((mx - f / 2) * w - sx)), x1 = Math.min(w - n, Math.round((mx - f / 2) * w + sx)), y0 = Math.max(0, Math.round((my - f / shape / tall / 2) * h - sy)), y1 = Math.min(h - m, Math.round((my - f / shape / tall / 2) * h + sy))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const s = alike(a, n, m, b, w, x, y); if (s > best.score) best = { score: s, box: [x / w, y / h, n / w, m / h] } }
    }
    return best !== from
  }
  for (const [x, y, w, h] of near) await look(1200, Array.from({ length: 19 }, (_, i) => w * 0.7 * 1.045 ** i).filter((f) => f <= 1), [x + w / 2, y + h / 2], [w * 0.2 + 0.02, h * 0.6 + 0.02])
  if (!best.box) return best
  for (const [area, step, d] of [[6000, 0.012, 0.01], [16000, 0.004, 0.004]]) {
    const [x, y, w, h] = best.box; best = { score: 0, box: best.box }
    await look(area, [-3, -2, -1, 0, 1, 2, 3].map((i) => w * (1 + i * step)).filter((f) => f <= 1), [x + w / 2, y + h / 2], [d, d])
  }
  return best
}

if (lookAt) {
  mkdirSync(lookAt, { recursive: true })
  const pages = new Map()
  for (const x of list) { const p = pageOf(x); pages.set(p.file, [...(pages.get(p.file) ?? []), x.id]) }
  let n = 0; const notes = []
  for (const [file, ids] of pages) { const out = `${String(n++).padStart(2, '0')}.jpg`; await sharp(path.join(DATA, file), { limitInputPixels: false }).rotate().resize({ width: 1900, height: 1900, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).jpeg({ quality: 78 }).toFile(path.join(lookAt, out)); notes.push(`${out} ${ids.join(' ')}`) }
  writeFileSync(path.join(lookAt, 'list.txt'), notes.join('\n')); console.log(`${pages.size} pages for ${list.length} records`)
} else {
  const passed = existsSync(PASSED) ? read(PASSED) : {}, out = path.join(DATA, 'parts/views/artifacts'), tmp = `${out}.next`
  rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true })
  const index = {}, made = new Map()
  for (const x of list.filter((y) => passed[y.id])) {
    const p = pageOf(x), file = path.join(DATA, p.file)
    if (!made.has(p.file)) {
      const src = readFileSync(file), hash = createHash('sha256').update(src).digest('hex').slice(0, 12), sizes = []
      const { width, height } = (await sharp(src, { limitInputPixels: false }).rotate().toBuffer({ resolveWithObject: true })).info
      for (const w of [1000, 2000, 3200]) { const real = Math.min(w, width), name = `${hash}-${real}.webp`; await sharp(src, { limitInputPixels: false }).rotate().resize({ width: real }).webp({ quality: 74 }).toFile(path.join(tmp, name)); sizes.push({ w: real, src: name }); if (real === width) break }
      const look = await sharp(src, { limitInputPixels: false }).rotate().resize({ width: Math.min(width, 2400) }).removeAlpha().greyscale().png().toBuffer()
      made.set(p.file, { width, height, sizes, look: { data: look, width, height } })
    }
    const page = made.get(p.file), lines = x.lines.filter((l) => x.pages[(l.page ?? 1) - 1] === p).map((l) => l.box.map((v) => +v.toFixed(5)))
    // Pictures pieced together from several lines have no one place on the page, and those fade from one to the other instead.
    const all = lines.length > 1 ? [[Math.min(...lines.map((l) => l[0])), Math.min(...lines.map((l) => l[1])), Math.max(...lines.map((l) => l[0] + l[2])), Math.max(...lines.map((l) => l[1] + l[3]))]].map(([a, b, c, d]) => [a, b, c - a, d - b]) : []
    const got = await whereIs(made.get(p.file).look, [...lines, ...all], path.join(F, x.shown)), sure = got.score > 0.8
    index[x.id] = { width: page.width, height: page.height, sizes: page.sizes, at: sure ? got.box.map((v) => +v.toFixed(5)) : null, lines }
    console.log(x.id, `${page.width}x${page.height}`, lines.length, sure ? 'found' : 'NOT found', got.score.toFixed(2))
  }
  const starts = path.join(DATA, 'parts/views/artifacts-starts.json') // where the family's words start on each strip, written by hand after looking
  writeFileSync(path.join(tmp, 'index.json'), JSON.stringify({ pages: index, starts: existsSync(starts) ? read(starts) : {} }))
  const old = `${out}.old`; rmSync(old, { recursive: true, force: true }); if (existsSync(out)) renameSync(out, old); renameSync(tmp, out)
  if (existsSync(path.join(old, 'hosted-ok'))) console.log('The last one was marked for hosting. Look at this one and mark it again.')
  rmSync(old, { recursive: true, force: true }); console.log(`${Object.keys(index).length} records, ${made.size} pages`)
}
