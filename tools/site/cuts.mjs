// The parts of scans a view shows, cut while the site is packed, so a strip never loads the whole page it's from.
// A view asks for one in its own files (parts/views/<view>/*.json): anything there with a `picture` and one of these has it cut.
//   look   the part a computer shows          [left, top, width, height], 0 to 1
//   phone  the parts a phone shows            a list of the same
//   small  the small picture in a row         [left, top, height]; its shape is the row's
// The cuts go in the view's own folder, and beside what was asked for, as `cuts`. pack.mjs calls `cutParts`, then `checkCuts` before the build replaces the old one.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { windowOn } from '../../app/src/ui/fit.ts'

/** The widest each is made, in pixels. Below that a cut keeps every pixel of its ink. That's more than a sharp screen draws (1,380 on a computer, about 1,100 on a phone, 288 in a
 *  row), on purpose: a file only just as wide as it's drawn is softened when the browser fits it, and handwriting shows it first. */
export const WIDEST = { look: 2100, phone: 1600, small: 600 }
const ROW = 96 / 74, QUALITY = 84
const read = (f) => JSON.parse(readFileSync(f, 'utf8')), sum = (b) => createHash('sha256').update(b).digest('hex')
/** A scan the right way up: how big it is, and one part of it straight from the file, so its ink is only ever squeezed once. */
const pageOf = async (file) => { const data = readFileSync(file), { width, height, orientation = 1 } = await sharp(data).metadata(), [W, H] = orientation > 4 ? [height, width] : [width, height]; return { W, H, part: (box) => sharp(data).rotate().extract(box).png().toBuffer() } }
const inside = (r) => Array.isArray(r) && r.length === 4 && r.every((n) => Number.isFinite(n) && n >= 0) && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001

/** What one thing in a view's file asks for, by the picture's shape. Under a rule about showing it (`show`) a picture has no part, and only a strip gets its small one. */
export function partsOf(x, ratio) {
  const small = Array.isArray(x.small) ? [['small', windowOn(x.small, ratio, ROW)]] : []
  return x.show ? (x.show === 'strip' && ratio > 2.6 ? small : []) : [...(x.look ? [['look', x.look]] : []), ...(x.phone ?? []).map((p) => ['phone', p]), ...small]
}
/** Every object in a view's file that names a picture. */
const asking = (x, all = []) => { if (Array.isArray(x)) x.forEach((v) => asking(v, all)); else if (x && typeof x === 'object') { if (typeof x.picture === 'string') all.push(x); Object.values(x).forEach((v) => asking(v, all)) } return all }
const filesIn = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((n) => n.endsWith('.json')).map((n) => path.join(dir, n))
const boxOf = ([x, y, w, h], { W, H }) => { const left = Math.min(W - 1, Math.round(x * W)), top = Math.min(H - 1, Math.round(y * H)); return { left, top, width: Math.max(1, Math.min(W - left, Math.round(w * W))), height: Math.max(1, Math.min(H - top, Math.round(h * H))) } }

/** The pictures already in this copy, by id, with the file each came from. In a hosted copy nothing held is among them. `uncut` has the ones with a rule about how they're shown
 *  (site-content/picture-rules.json): asking for a part of one stops the build. */
export const sourcesOf = ({ ready, pictures, inSections, uncut = [] }) => { const from = new Map(pictures.map((x) => [x.id, x])), all = new Map([...inSections.map(({ pic, from: file }) => [pic.id, { file, whole: !!pic.whole }]), ...ready.map((x) => [x.id, { file: from.get(x.id).from, whole: !!x.whole, trim: !!from.get(x.id).trim }])]); for (const id of uncut) if (all.has(id)) all.get(id).ruled = true; return all }

/** Cuts them. `views` is each view's folder in this copy, and `sources` the pictures already in it, by id: the file, and `whole` for one that's never cut. A held picture
 *  isn't among them, so nothing can be cut from one. Gives back `views`, since a folder's name changes with what's in it. */
export async function cutParts({ out, views, sources }) {
  const now = { ...views }
  for (const [id, folder] of Object.entries(views)) {
    const dir = path.join(out, folder), open = new Map(); let made = 0
    for (const f of filesIn(dir)) {
      const doc = read(f), all = asking(doc).filter((x) => sources.has(x.picture)); let some = false
      for (const x of all) {
        const from = sources.get(x.picture); if (from.ruled && (x.look || x.phone?.length || Array.isArray(x.small))) throw new Error(`${x.id ?? x.picture} in ${id} asks for part of a picture with a rule against it (${x.picture})`)
        if (from.whole || from.trim || !partsOf(x, 3).length) continue
        if (!open.has(from.file)) open.set(from.file, await pageOf(from.file))
        const page = open.get(from.file), cuts = []
        for (const [use, at] of partsOf(x, page.W / page.H)) {
          if (!inside(at)) throw new Error(`The ${use} for ${x.id ?? x.picture} in ${id} isn't inside its picture`)
          const box = boxOf(at, page), ink = await page.part(box), w = Math.min(WIDEST[use], box.width), src = `cuts/${sum(ink).slice(0, 16)}-${w}.webp`
          mkdirSync(path.join(dir, 'cuts'), { recursive: true })
          if (!existsSync(path.join(dir, src))) { await sharp(ink).resize({ width: w }).webp({ quality: QUALITY }).toFile(path.join(dir, src)); made++ }
          cuts.push({ use, at, w: box.width, h: box.height, sizes: [{ w, src }] })
        }
        x.cuts = cuts; some = true
      }
      if (some) writeFileSync(f, JSON.stringify(doc))
    }
    if (!made) continue
    // The name comes from the words and the cuts, so a browser that kept the old folder asks for the new one.
    const h = createHash('sha256'); for (const n of readdirSync(dir, { recursive: true }).map(String).filter((n) => n.endsWith('.json')).sort()) h.update(n).update(readFileSync(path.join(dir, n)))
    now[id] = `parts/view_${id}-${sum(`${folder} ${h.digest('hex')}`).slice(0, 10)}/`
    renameSync(dir, path.join(out, now[id]))
  }
  return now
}

const gray = async (img, width, height) => (await sharp(img).flatten({ background: '#fff' }).resize(width, height, { fit: 'fill' }).grayscale().raw().toBuffer())
/** How alike two pictures of one size are, by their ink and not their brightness: 1 is the same. Two blank ones are the same when they're the same gray. */
export function alike(a, b) {
  const n = a.length, mean = (v) => v.reduce((s, x) => s + x, 0) / n, ma = mean(a), mb = mean(b)
  let ab = 0, aa = 0, bb = 0; for (let i = 0; i < n; i++) { const p = a[i] - ma, q = b[i] - mb; ab += p * q; aa += p * p; bb += q * q }
  if (aa / n < 4 && bb / n < 4) return Math.abs(ma - mb) < 6 ? 1 : 0
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0
}
/** They're compared this small, so the squeezing doesn't count and the lines of ink do. On the real scans the right part scores 0.95 or more, and one a little off never passes 0.4. */
const SEEN = 200, LEAST = 0.9
/** The last look at the cuts in a finished copy. It trusts no name: each file has to be asked for by something in its view, by a picture that's in this copy, and its ink has
 *  to be that part of that picture. `sources` is the same list `cutParts` had, and `held` the files that stay on this Mac. Gives back what's wrong. */
export async function checkCuts({ out, views, sources, held = [] }) {
  const wrong = [], open = new Map(), kept = new Set(held.filter((f) => existsSync(f)).map((f) => sum(readFileSync(f))))
  for (const [id, folder] of Object.entries(views)) {
    const dir = path.join(out, folder), there = existsSync(path.join(dir, 'cuts')) ? readdirSync(path.join(dir, 'cuts')).map((n) => `cuts/${n}`) : [], known = new Set()
    for (const x of filesIn(dir).flatMap((f) => asking(read(f))).filter((x) => x.cuts?.length)) {
      const from = sources.get(x.picture)
      if (!from) { wrong.push(`${id} has a cut of a picture that isn't in this copy (${x.picture})`); continue }
      if (from.whole || from.ruled) { wrong.push(`${id} cuts a picture that may only be shown whole (${x.picture})`); continue }
      if (!open.has(from.file)) open.set(from.file, { ...(await pageOf(from.file)), held: kept.has(sum(readFileSync(from.file))) })
      const page = open.get(from.file)
      if (page.held) { wrong.push(`${id} has a cut of a picture that stays on this Mac (${x.picture})`); continue }
      const may = partsOf(x, page.W / page.H).map(([use, at]) => `${use} ${at}`)
      for (const c of x.cuts) {
        if (!may.includes(`${c.use} ${c.at}`)) { wrong.push(`${id} has a cut nothing asks for (${x.picture})`); continue }
        const w = Math.min(SEEN, c.w), h = Math.max(1, Math.round((w * c.h) / c.w)), ink = await gray(await page.part(boxOf(c.at, page)), w, h)
        for (const s of c.sizes) {
          known.add(s.src); const f = path.join(dir, s.src)
          if (!existsSync(f)) wrong.push(`${id} lists a cut that isn't there: ${s.src}`)
          else if (alike(ink, await gray(readFileSync(f), w, h)) < LEAST) wrong.push(`A cut in ${id} doesn't show the part of the picture it says it does: ${s.src}`)
        }
      }
    }
    for (const n of there) if (!known.has(n)) wrong.push(`A cut nobody uses is in ${id}: ${n}`)
  }
  return [...new Set(wrong)]
}
