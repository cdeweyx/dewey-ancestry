// Tells when two files are the same photo, from the pictures themselves: a copy at another size, or a piece cut out of it. Captions
// can't say, since two of one photo can be worded differently, or one of them can have no words at all.
import { readFileSync } from 'node:fs'
import sharp from 'sharp'

const LONG = 64, NARROW = 14 // the larger one's longer side, and the narrowest a cut-out is looked for inside it
/** The real family's repeats all match by .96 or more, and no two different photos of one person by more than .72. */
export const SAME = 0.9

async function open(file) {
  const { data, info } = await sharp(readFileSync(file)).rotate().flatten({ background: '#fff' }).greyscale().resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true }).raw().toBuffer({ resolveWithObject: true })
  const raw = { width: info.width, height: info.height, channels: info.channels }
  const sizes = new Map()
  return { w: info.width, h: info.height, at: (w) => sizes.get(w) ?? sizes.set(w, sharp(data, { raw }).resize({ width: w }).extractChannel(0).raw().toBuffer({ resolveWithObject: true }).then((r) => ({ d: r.data, w: r.info.width, h: r.info.height }))).get(w) }
}
/** How alike a small picture and one spot of a larger one are, whatever the light: 1 is the same. */
function alike(large, small, x0, y0) {
  const n = small.w * small.h
  let a1 = 0, b1 = 0, a2 = 0, b2 = 0, ab = 0
  for (let y = 0; y < small.h; y++) for (let x = 0; x < small.w; x++) {
    const a = large.d[(y + y0) * large.w + x + x0], b = small.d[y * small.w + x]
    a1 += a; b1 += b; a2 += a * a; b2 += b * b; ab += a * b
  }
  const spread = (a2 - a1 * a1 / n) * (b2 - b1 * b1 / n)
  return spread > 0 ? (ab - a1 * b1 / n) / Math.sqrt(spread) : 0
}
/** The best match for one picture anywhere inside another, at any size. */
async function inside(one, other) {
  const large = await other.at(Math.max(1, Math.round(other.w >= other.h ? LONG : LONG * other.w / other.h)))
  let best = 0
  for (let w = Math.min(NARROW, large.w); w <= large.w; w++) {
    const small = await one.at(w)
    if (small.h > large.h) break
    for (let y = 0; y <= large.h - small.h; y++) for (let x = 0; x <= large.w - small.w; x++) best = Math.max(best, alike(large, small, x, y))
  }
  return best
}
/** The ids in `own` that are the same photo as one of the same person in `found`. A file that isn't there matches nothing. */
export async function repeats(own, found) {
  const files = new Map(), look = (f) => files.get(f) ?? files.set(f, open(f).catch((e) => { if (e.code === 'ENOENT') return null; throw e })).get(f)
  const out = new Set()
  for (const x of own) for (const y of found) {
    if (out.has(x.id) || x.people[0] !== y.people[0]) continue
    const [a, b] = await Promise.all([look(x.from), look(y.from)])
    if (a && b && (await inside(a, b) >= SAME || await inside(b, a) >= SAME)) out.add(x.id)
  }
  return out
}
