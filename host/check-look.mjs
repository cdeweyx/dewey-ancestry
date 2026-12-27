// Each picture in the Story film is the one it says it is. check-film.mjs only sees that a file is there, so here each one is made again from our own picture, with the same trim and cut, and compared.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
const sharp = createRequire(path.resolve(process.argv[4] ?? path.join(import.meta.dirname, '..'), 'package.json'))('sharp')
/** How far apart two pictures may be, from 0 to 100, and still be the same one. In the film of December 26, 2026 the same picture was 6.3 apart at most, from being made smaller, and the two most alike different ones were 31.6 apart.
 * If this ever stops a right picture, or two of ours come closer than this, measure both again before changing it. */
export const NEAR = 10
/** A picture's light and dark in 48 by 48 squares, and how far apart two of those are. */
export const shades = async (b) => { const d = [...await sharp(b).rotate().flatten({ background: '#fff' }).greyscale().resize(48, 48, { fit: 'fill' }).raw().toBuffer()], m = d.reduce((a, c) => a + c, 0) / d.length, z = d.map((x) => x - m), l = Math.hypot(...z) || 1; return z.map((x) => x / l) }
export const apart = (a, b) => Math.round(1000 * (1 - a.reduce((n, x, i) => n + x * b[i], 0))) / 10
/** Our own picture with the film's trim and cut, the way tools/site/film.mjs does it. */
export async function cutLike(b, p) {
  let i = sharp(b).rotate(); if (p.trim) i = i.trim({ threshold: 24 })
  const { data, info: { width: w, height: h } } = await i.png().toBuffer({ resolveWithObject: true }); if (!p.crop) return data
  const [x, y, a, c] = p.crop; return sharp(data).extract({ left: Math.round(x * w), top: Math.round(y * h), width: Math.round(a * w), height: Math.round(c * h) }).png().toBuffer()
}
/** What a map's file has to be, byte for byte. Pictures of the map look alike, so light and dark can't tell them apart. The size and quality are the ones in tools/site/pack.mjs (writeSizes): if those change, or sharp does, every map stops here until this says the same. */
export const mapFile = (b, asked, w) => sharp(b).rotate().resize({ width: w }).webp({ quality: asked > 1600 ? 84 : 80 }).toBuffer()
/** What's wrong with the film's pictures. `film` is the copy's, `ours` is film.json, `from` gives our own file for a picture, and `site` is the copy's folder. `seen` says what was compared. */
export async function strangers(film, ours, { from, site }) {
  const wrong = [], seen = { looks: 0, maps: 0, far: 0 }, sum = (b) => createHash('sha256').update(b).digest('hex')
  for (const [k, p] of Object.entries(film.pics ?? {})) {
    const o = ours.pics?.[k], at = o && from(o); if (!o) continue // check-film.mjs has already stopped it
    if (!at || !existsSync(at)) { wrong.push(`Our own file for the film's picture ${k} isn't there, so nothing can be compared with it`); continue }
    const b = readFileSync(at), want = o.map ? null : await shades(await cutLike(b, o))
    for (const [i, z] of (p.sizes ?? []).entries()) {
      const f = path.join(site, z.src); if (!existsSync(f)) continue // and this
      const got = readFileSync(f)
      if (o.map) { seen.maps++; if (sum(got) !== sum(await mapFile(b, o.widths?.[i], z.w))) wrong.push(`The film's picture ${k} isn't our own picture of the map, byte for byte: ${z.src}`); continue }
      const d = apart(want, await shades(got)); seen.looks++; seen.far = Math.max(seen.far, d); if (d > NEAR) wrong.push(`The film's picture ${k} doesn't look like ours (${d} apart, and ${NEAR} is the most): ${z.src}`)
    }
  }
  return { wrong, seen }
}
