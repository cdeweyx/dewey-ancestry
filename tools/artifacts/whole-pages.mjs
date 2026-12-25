// Makes the whole pages behind the records, for the Artifacts view, into parts/views/artifacts in the data folder.
//   node tools/artifacts/whole-pages.mjs --look <folder>   copies to look at first, one file a page, and what each is for
//   node tools/artifacts/whole-pages.mjs                   the real ones, only for pages somebody has looked at and passed
// A page goes in when finds/whole-pages.json says it's ready, its picture may go in the hosted copy, and it's in
// parts/views/artifacts-passed.json with the first 12 characters of its page's sha256, written by hand after looking. Nothing from 1950 on goes in, since somebody on it may
// be living (app/src/views/artifacts/private.ts). It prints ids and sizes only.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import sharp from 'sharp'
import { DATA } from '../site/data-folder.mjs'
import { goldOf, partOf } from '../../app/src/views/artifacts/made.ts'
import { inkIn, whiteRows } from './between-lines.mjs'
import { goesOnline, hangs, MOST_BYTES, onlyOf, pageOf, ruled, whichPages } from './which-pages.mjs'

sharp.concurrency(2)
const read = (f) => JSON.parse(readFileSync(f, 'utf8')), F = path.join(DATA, 'finds')
const finds = read(path.join(F, 'finds.json')).items
const PASSED = path.join(DATA, 'parts/views/artifacts-passed.json')
// Pictures with a written rule about how they may be shown only ever open whole.
const RULES = path.join(DATA, 'site-content/picture-rules.json'), together = ruled(read(RULES))
const list = whichPages(finds, read(path.join(F, 'whole-pages.json')).items).filter((x) => !together.includes(x.id))
const lookAt = process.argv.includes('--look') ? process.argv[process.argv.indexOf('--look') + 1] : null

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
  const index = {}, made = new Map(), sum = (b) => createHash('sha256').update(b).digest('hex').slice(0, 12)
  // Lining a picture up with its page is slow, so what was worked out last time stands for as long as both files are the same.
  const NOTES = path.join(DATA, 'parts/views/artifacts-worked-out.json'), was = existsSync(NOTES) ? read(NOTES) : {}, notes = {}
  const make = async (p, least) => {
    const src = readFileSync(path.join(DATA, p.file)), hash = sum(src), open = () => sharp(src, { limitInputPixels: false }).rotate(), sizes = []
    const { width, height } = was[hash] ?? (await open().toBuffer({ resolveWithObject: true })).info
    notes[hash] = { width, height }
    // It opens on the family's lines at about 830 pixels wide, and a sharp screen needs twice that.
    const need = Math.min(width, Math.ceil(1700 / Math.max(least + 0.02, 830 / width) / 100) * 100)
    for (const w of [1000, 2000, 3200, ...(need > 3200 ? [need] : [])]) {
      const real = Math.min(w, width), name = `${hash}-${real}.webp`, had = path.join(out, name)
      if (existsSync(had)) copyFileSync(had, path.join(tmp, name)); else await open().resize({ width: real }).webp({ quality: 74 }).toFile(path.join(tmp, name))
      if (statSync(path.join(tmp, name)).size > MOST_BYTES) throw new Error(`${name} is over ${MOST_BYTES / 1024 / 1024} MB`)
      sizes.push({ w: real, src: name }); if (real === width) break
    }
    return { hash, width, height, sizes, look: async () => ({ width, height, data: await open().resize({ width: Math.min(width, 2400) }).removeAlpha().greyscale().png().toBuffer() }) }
  }
  const one = async (x) => {
    const p = pageOf(x); if (!made.has(p.file)) made.set(p.file, make(p, Math.min(...list.filter((y) => pageOf(y).file === p.file).flatMap((y) => y.lines.map((l) => l.box[2])))))
    const page = await made.get(p.file)
    if (passed[x.id] !== page.hash) { console.log(x.id, 'left out: its page has changed since somebody looked at it'); return }
    const lines = x.lines.filter((l) => (l.page ?? 1) === (x.lines[0].page ?? 1)).map((l) => l.box.map((v) => +v.toFixed(5)))
    // Pictures pieced together from several lines may have no one place on the page, and those fade from one to the other instead.
    const all = lines.length > 1 ? [[Math.min(...lines.map((l) => l[0])), Math.min(...lines.map((l) => l[1])), Math.max(...lines.map((l) => l[0] + l[2])), Math.max(...lines.map((l) => l[1] + l[3]))]].map(([a, b, c, d]) => [a, b, c - a, d - b]) : []
    const shown = path.join(F, x.shown), key = `${page.hash} ${sum(readFileSync(shown))}`
    if (!(key in was)) { const got = await whereIs(await page.look(), [...lines, ...all], shown); was[key] = got.score > 0.8 ? got.box.map((v) => +v.toFixed(5)) : null; console.log(x.id, was[key] ? 'found on its page' : 'has no one place on its page', got.score.toFixed(2)) }
    notes[key] = was[key]
    // Two boxes or more and the picture was pieced together, so it has no one place, however well the head of the page lines up.
    index[x.id] = { width: page.width, height: page.height, sizes: page.sizes, at: x.lines.length > 1 ? null : was[key], lines }
  }
  const todo = list.filter((x) => passed[x.id]); await Promise.all([0, 1, 2].map(async () => { while (todo.length) await one(todo.shift()) }))
  // Written by hand after looking: where the family's words start on each strip, where the wall's narrower window starts when that would cut a word, the row each title is about, and the records a phone opens on.
  const online = new Set(finds.filter((x) => goesOnline(x) && hangs(x)).map((x) => x.id)), byHand = (n) => { const f = path.join(DATA, `parts/views/artifacts-${n}.json`); return onlyOf(existsSync(f) ? read(f) : {}, online) }
  const places = Object.fromEntries(finds.filter((x) => goesOnline(x) && hangs(x) && x.place).map((x) => [x.id, x.place]))
  // The white under each record's lines, so its window ends between two of them. Looked for a little farther down than the tallest screen shows.
  const all = { pages: index, rows: byHand('rows'), lines: byHand('lines') }, white = async (id) => {
    const page = index[id], gold = goldOf(all, { id, says: [{ id }] }, page), part = partOf(page, gold, 835, 1300, /census/.test(id)); if (!part) return
    const [x, , w] = part.at, y = Math.max(...gold.map((g) => g[1] + g[3])), h = Math.min(1 - y, 1300 * w / (page.height / page.width * part.wide)), file = page.sizes.find((s) => s.w * w >= part.wide) ?? page.sizes.at(-1), m = await sharp(path.join(tmp, file.src)).metadata()
    const left = Math.round(x * m.width), top = Math.round(y * m.height), width = Math.min(m.width - left, Math.round(w * m.width)), height = Math.min(m.height - top, Math.round(h * m.height)); if (width < 50 || height < 50) return
    const tall = Math.round(height * part.wide / width), rows = whiteRows(await inkIn(await sharp(path.join(tmp, file.src)).extract({ left, top, width, height }).resize(part.wide, tall, { fit: 'fill' }).png().toBuffer()))
    // The last pixel of a stretch may touch the next line's tallest letters.
    page.white = rows.map(([a, b]) => [a, b].map((v, i) => +(y + ((v - i) / tall) * (height / m.height)).toFixed(4)))
  }
  const left = Object.keys(index); await Promise.all([0, 1, 2].map(async () => { while (left.length) await white(left.shift()) }))
  // A page nothing points at any more doesn't go.
  const used = new Set(Object.values(index).flatMap((x) => x.sizes.map((s) => s.src))); for (const n of readdirSync(tmp)) if (!used.has(n)) rmSync(path.join(tmp, n))
  writeFileSync(path.join(tmp, 'index.json'), JSON.stringify({ pages: index, starts: byHand('starts'), leads: byHand('leads'), rows: byHand('rows'), lines: byHand('lines'), first: byHand('first'), places, together: finds.filter((x) => goesOnline(x) && together.includes(x.id)).map((x) => x.id) })); writeFileSync(NOTES, JSON.stringify(notes))
  // Everything in here goes online by which-pages.mjs, and Conor's lead said yes to that. So it's marked, and the hosted copy takes it.
  writeFileSync(path.join(tmp, 'hosted-ok'), '')
  const old = `${out}.old`; rmSync(old, { recursive: true, force: true }); if (existsSync(out)) renameSync(out, old); renameSync(tmp, out); rmSync(old, { recursive: true, force: true })
  console.log(`${Object.keys(index).length} records, ${used.size} files, marked for hosting. Not looked at yet: ${list.filter((x) => !passed[x.id]).map((x) => x.id).join(' ') || 'none'}`)
}
