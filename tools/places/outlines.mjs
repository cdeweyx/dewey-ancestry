// Draws the small outlines in the Places list, for a place with no photo: the place in full light with one line around it, and the land around it paler.
//   node tools/places/outlines.mjs --heights <folder of ETOPO 15s surface tiles> --shapes <folder of Natural Earth .shp and .dbf> [--only id,id] [--to folder]
// `row` in atlas.json names the states, or a country and the spot in it for a district with no outline of its own. Same public-domain sources as land.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import sharp from 'sharp'
import { PIECES, toEarth, toPlane } from '../../app/src/views/places/plane.ts'
import { DATA } from '../site/data-folder.mjs'

const { values: v } = parseArgs({ options: { heights: { type: 'string' }, shapes: { type: 'string' }, only: { type: 'string' }, to: { type: 'string' } } })
const home = path.join(DATA, 'parts/views/places'), out = path.resolve(v.to ?? home), only = v.only?.split(',')
const atlas = JSON.parse(readFileSync(path.join(home, 'atlas.json'), 'utf8'))
mkdirSync(out, { recursive: true })
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }

// ---- heights: a grid over any box, averaged down when the picture doesn't need every cell
const N = 240, SIDE = 3600, tiles = new Map()
const tileName = (top, left) => `${top < 0 ? 'S' : 'N'}${String(Math.abs(top)).padStart(2, '0')}${left < 0 ? 'W' : 'E'}${String(Math.abs(left)).padStart(3, '0')}`
async function part(top, left, box) {
  const file = path.join(v.heights, `${tileName(top, left)}.tif`)
  if (!existsSync(file)) return null
  const { data, info } = await sharp(file, { limitInputPixels: false }).extract(box).raw({ depth: 'float' }).toBuffer({ resolveWithObject: true })
  const a = new Float32Array(data.buffer, data.byteOffset, data.length / 4)
  return info.channels === 1 ? a : a.filter((_, i) => i % info.channels === 0)
}
async function heights([w, s, e, n], m) {
  const x0 = Math.floor(w * N / m) - 3, x1 = Math.ceil(e * N / m) + 3, y0 = Math.floor(-n * N / m) - 3, y1 = Math.ceil(-s * N / m) + 3, W = x1 - x0, H = y1 - y0
  const sum = new Float32Array(W * H), many = new Uint16Array(W * H)
  for (let top = Math.ceil(n / 15) * 15; top > s; top -= 15) for (let left = Math.floor(w / 15) * 15; left < e; left += 15) {
    const ox = left * N, oy = -top * N, l = Math.max(0, x0 * m - ox), t = Math.max(0, y0 * m - oy), r = Math.min(SIDE, x1 * m - ox), b = Math.min(SIDE, y1 * m - oy)
    if (r <= l || b <= t) continue
    const a = await part(top, left, { left: l, top: t, width: r - l, height: b - t })
    if (!a) { console.warn(`No heights for ${tileName(top, left)}`); continue }
    for (let j = t, i = 0; j < b; j++) for (let k = l; k < r; k++, i++) { const at = (Math.floor((j + oy) / m) - y0) * W + Math.floor((k + ox) / m) - x0; sum[at] += a[i]; many[at]++ }
  }
  for (let i = 0; i < sum.length; i++) sum[i] = many[i] ? sum[i] / many[i] : -50
  return { g: sum, W, H, x0, y0, per: N / m }
}
const bicubic = (t) => [(-t + 2 * t * t - t * t * t) / 2, (2 - 5 * t * t + 3 * t * t * t) / 2, (t + 4 * t * t - 3 * t * t * t) / 2, (-t * t + t * t * t) / 2]
function reader({ g, W, H, x0, y0, per }) {
  return (lat, lon) => {
    const x = lon * per - x0 - 0.5, y = -lat * per - y0 - 0.5, i = Math.floor(x), j = Math.floor(y), a = bicubic(x - i), b = bicubic(y - j)
    let s = 0
    for (let q = 0; q < 4; q++) { const row = clamp(j + q - 1, 0, H - 1) * W; for (let p = 0; p < 4; p++) s += a[p] * b[q] * g[row + clamp(i + p - 1, 0, W - 1)] }
    return s
  }
}
/** The shore is where the height crosses zero. Cliffs and depths are cut off first, so a steep wall doesn't push it sideways, and one light blur takes off the steps. */
function shoreOf(h) {
  const { g, W, H } = h, c = g.map((x) => clamp(x, -25, 25)), o = new Float32Array(c.length), k = [0.2, 0.6, 0.2]
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) s += k[p + 1] * k[q + 1] * c[clamp(y + q, 0, H - 1) * W + clamp(x + p, 0, W - 1)]; o[y * W + x] = s }
  return { ...h, g: o }
}

// ---- Natural Earth
const shapes = new Map()
function shape(name) {
  if (shapes.has(name)) return shapes.get(name)
  const b = readFileSync(path.join(v.shapes, `${name}.shp`)), db = readFileSync(path.join(v.shapes, `${name}.dbf`)), list = []
  const head = db.readUInt16LE(8), size = db.readUInt16LE(10), cols = []
  for (let o = 32, at = 1; db[o] !== 13; o += 32) { const nm = db.toString('latin1', o, o + 11).replace(/\0.*/s, '').toLowerCase(); cols.push([nm, at, db[o + 16]]); at += db[o + 16] }
  for (let o = 100, i = 0; o < b.length; i++) {
    const len = b.readInt32BE(o + 4) * 2, p = o + 8, kind = b.readInt32LE(p), lines = []
    if (kind % 10 === 5 || kind % 10 === 3) {
      const np = b.readInt32LE(p + 36), nv = b.readInt32LE(p + 40), from = p + 44 + np * 4
      for (let j = 0; j < np; j++) { const s = b.readInt32LE(p + 44 + j * 4), e = j + 1 < np ? b.readInt32LE(p + 48 + j * 4) : nv, r = []; for (let q = s; q < e; q++) r.push([b.readDoubleLE(from + q * 16 + 8), b.readDoubleLE(from + q * 16)]); lines.push(r) }
    }
    const row = head + i * size, is = (n) => { const c = cols.find((x) => x[0] === n); return c ? db.toString('utf8', row + c[1], row + c[1] + c[2]).replace(/\0/g, '').trim() : '' }
    list.push({ lines, rank: Number(is('scalerank') || 5), kind: is('featurecla'), country: is('adm0_a3') || is('sov_a3'), name: is('name'), part: is('geonunit') })
    o = p + len
  }
  shapes.set(name, list); return list
}
const near = (r, [w, s, e, n]) => r.some(([a, o]) => o > w && o < e && a > s && a < n)

// ---- one picture
async function draw({ id, piece, x0, y0, wide, tall, px, fade, home: lit }) {
  const W = px, H = Math.round((px * tall) / wide), unit = wide / px, P = PIECES[piece]
  let box = [180, 90, -180, -90]
  for (let i = 0; i <= 20; i++) for (const [x, y] of [[x0 + (wide * i) / 20, y0], [x0 + (wide * i) / 20, y0 + tall], [x0, y0 + (tall * i) / 20], [x0 + wide, y0 + (tall * i) / 20]]) { const [a, o] = toEarth(x, y, P); box = [Math.min(box[0], o), Math.min(box[1], a), Math.max(box[2], o), Math.max(box[3], a)] }
  box = [box[0] - 0.1, box[1] - 0.1, box[2] + 0.1, box[3] + 0.1]
  const kmPx = unit / P.scale, m = clamp(Math.floor(kmPx / 0.46), 1, 6), high = await heights(box, m), read = reader(high), shore = reader(shoreOf(high))
  // Flat shapes, in this picture's own pixels
  const at = ([a, o]) => { const [x, y] = toPlane(a, o, P); return `${((x - x0) / unit).toFixed(1)} ${((y - y0) / unit).toFixed(1)}` }
  const d = (list) => list.flatMap((s) => s.lines).filter((r) => near(r, box)).map((r) => `M${r.map(at).join('L')}`).join('')
  const paint = async (inside) => (await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/>${inside}</svg>`)).extractChannel(0).raw().toBuffer())
  const deep = kmPx > 1.2 ? 4 : kmPx > 0.5 ? 6 : 12, rivers = [...shape('ne_10m_rivers_lake_centerlines'), ...(piece === 'america' ? shape('ne_10m_rivers_north_america') : [])].filter((r) => r.rank <= deep)
  const by = (lo, hi, w) => `<path d="${d(rivers.filter((r) => r.rank > lo && r.rank <= hi))}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
  const big = clamp(1.4 / kmPx, 1.2, 8) * (W / 1600) * (fade ? 0.8 : 1)
  const lakes = d(shape('ne_10m_lakes').filter((r) => r.rank <= deep + 1 && !/reservoir/i.test(r.kind))) // a dam came after the family, so its river is drawn instead. The bigger American list doesn't say which are dammed
  const fresh = await paint(`<path d="${lakes}" fill="#fff" fill-rule="evenodd"/>${lit ? '' : `${by(-1, 3, big * 1.25)}${by(3, 6, big * 0.8)}${by(6, 12, big * 0.5)}`}`)
  // The place itself, in full light, with one line around the outside of it and none where its own parts meet.
  const edge = lit && `<path d="${d([{ lines: lit.edge }])}Z" fill-rule="evenodd" stroke-linejoin="round"`
  const own = lit && await paint(`${edge} fill="#fff" stroke="#fff" stroke-width="1"/>`)
  const [sx, sy] = lit?.spot ? at(lit.spot).split(' ') : [], dot = (r, c) => (sx ? `<circle cx="${sx}" cy="${sy}" r="${r}" fill="${c}"/>` : '')
  const line = lit && await paint(`${edge} fill="none" stroke="#fff" stroke-width="9"/>${edge} fill="#000" stroke="#000" stroke-width="1"/>${dot(24, '#000')}${dot(17, '#fff')}`)
  const dry = await paint(`<path d="${d(shape('ne_10m_land'))}Z" fill="#fff" fill-rule="evenodd"/>`)
  const h = new Float32Array(W * H), z = new Float32Array(W * H), lats = new Float32Array(W * H), lons = new Float32Array(W * H)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, [a, o] = toEarth(x0 + (x + 0.5) * unit, y0 + (y + 0.5) * unit, P); lats[i] = a; lons[i] = o; h[i] = read(a, o); z[i] = shore(a, o) }
  // One light, high on the left, like everything else on the site. Flat country gets more of it, up to a point.
  const slope = new Float32Array(W * H), step = 2 * kmPx * 1000, pick = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, l = h[y * W + Math.max(0, x - 1)], r = h[y * W + Math.min(W - 1, x + 1)], t = h[Math.max(0, y - 1) * W + x], b = h[Math.min(H - 1, y + 1) * W + x]; slope[i] = ((r - l) * 0.55 + (b - t) * 0.84) / step; if (z[i] > 0 && i % 7 === 0) pick.push(Math.abs(slope[i])) }
  pick.sort((a, b) => a - b)
  const full = Math.max(pick[Math.floor(pick.length * 0.97)] ?? 1, 0.012), rgba = Buffer.alloc(W * H * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, q = i * 4, s = clamp(slope[i] / full, -1.2, 1.2)
    const gx = (z[y * W + Math.min(W - 1, x + 1)] - z[y * W + Math.max(0, x - 1)]) / 2, gy = (z[Math.min(H - 1, y + 1) * W + x] - z[Math.max(0, y - 1) * W + x]) / 2
    let a = clamp(0.5 + z[i] / Math.max(0.6, Math.hypot(gx, gy)), 0, 1)
    if (lats[i] < 54 && h[i] > -12 && dry[i] > 200) a = 1 // the low country behind the dikes is land
    a *= 1 - fresh[i] / 255
    if (fade) a *= smooth(fade.s[0], fade.s[1], lats[i]) * smooth(fade.n[0], fade.n[1], lats[i]) * smooth(fade.e[0], fade.e[1], lons[i])
    if (own) a *= 0.34 + 0.66 * own[i] / 255
    const shade = s > 0 ? [-46 * s, -38 * s, -32 * s] : [-10 * s, -9 * s, -9 * s]
    rgba[q] = clamp(242 + shade[0], 0, 255); rgba[q + 1] = clamp(245 + shade[1], 0, 255); rgba[q + 2] = clamp(245 + shade[2], 0, 255); rgba[q + 3] = Math.round(a * 255)
    if (line?.[i]) { const t = line[i] / 255; rgba[q] += (61 - rgba[q]) * t; rgba[q + 1] += (73 - rgba[q + 1]) * t; rgba[q + 2] += (99 - rgba[q + 2]) * t; rgba[q + 3] = Math.max(rgba[q + 3], 255 * t) }
  }
  const made = sharp(rgba, { raw: { width: W, height: H, channels: 4 } }), files = []
  for (const w of px > 1200 && !fade ? [480, px] : [px]) { const src = `${id}-${w}.webp`; await made.clone().resize(w).webp({ quality: 82, alphaQuality: 90 }).toFile(path.join(out, src)); files.push({ w, src }) }
  console.log(id, W, H, `${kmPx.toFixed(2)} km a pixel`)
  return { piece, x: x0, y: y0, w: wide, h: tall, sizes: files }
}
/** Keeps the side of a line that `sign` says, for a part of a state. */
const cut = (ring, i, lim, sign) => ring.flatMap((p, k) => {
  const q = ring[(k + 1) % ring.length], a = sign * (p[i] - lim) >= 0, b = sign * (q[i] - lim) >= 0, t = (lim - p[i]) / (q[i] - p[i] || 1), x = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  return a ? (b ? [p] : [p, x]) : b ? [x] : []
})
/** The small picture in a list: a frame around the outline, or around a middle that's given. */
const small = ({ states, unit, within, at, km, spot }) => {
  const px = 480, by = 74 / 96
  let edge = shape('ne_10m_admin_1_states_provinces').filter((s) => (unit ? s.part === unit : s.country === 'USA' && states.includes(s.name))).flatMap((s) => s.lines)
  if (within) edge = edge.map((l) => cut(cut(l, 0, within[0], 1), 1, within[1], -1)).filter((l) => l.length)
  if (!edge.length) throw new Error(`No outline for ${states ?? unit}`)
  if (at) { const p = at[1] < -35 ? 'america' : 'europe', [x, y] = toPlane(...at), wide = km * PIECES[p].scale; return { piece: p, x0: x - wide / 2, y0: y - (wide * by) / 2, wide, tall: wide * by, px, home: { edge, spot } } }
  const p = edge[0][0][1] < -35 ? 'america' : 'europe', q = edge.flat().map((c) => toPlane(...c, PIECES[p])), x = q.map((c) => c[0]), y = q.map((c) => c[1]), least = (l) => l.reduce((a, b) => Math.min(a, b)), most = (l) => l.reduce((a, b) => Math.max(a, b))
  const w = most(x) - least(x), h = most(y) - least(y), wide = Math.max(w, h / by) * 1.18, tall = wide * by
  return { piece: p, x0: (least(x) + most(x)) / 2 - wide / 2, y0: (least(y) + most(y)) / 2 - tall / 2, wide, tall, px, home: { edge } }
}

const file = path.join(out, 'land.json'), made = {}
for (const a of atlas.areas) if (a.row && (!only || only.includes(a.id))) made[a.id] = await draw({ id: `row-${a.id}`, ...small(a.row) })
// Read again just before writing, since land.mjs keeps its own pictures in the same list.
const now = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
writeFileSync(file, JSON.stringify({ ...now, row: { ...now.row, ...made } }))
