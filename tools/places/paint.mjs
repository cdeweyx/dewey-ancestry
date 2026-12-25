// Paints the land the way the Overview does, laid flat: real heights, one light high on the left, cream and green ground, and a deep sea that
// pales at the shore. The heights are NOAA's ETOPO 2022 and the shores, rivers and lakes are Natural Earth's, both public domain.
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { toEarth, toPlane } from '../../app/src/views/places/plane.ts'

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** What the land fades into: the wall's own color. */
export const HAZE = [239, 243, 246]

// ---- heights: averaged a few cells at a time, and kept
const N = 240, SIDE = 3600
export function sources(heights, shapes) {
  const tiles = new Map(), lists = new Map()
  const tileName = (top, left) => `${top < 0 ? 'S' : 'N'}${String(Math.abs(top)).padStart(2, '0')}${left < 0 ? 'W' : 'E'}${String(Math.abs(left)).padStart(3, '0')}`
  async function tile(top, left, m) {
    const key = `${tileName(top, left)}-${m}`
    if (tiles.has(key)) return tiles.get(key)
    const file = path.join(heights, `${tileName(top, left)}.tif`)
    let out = null
    if (existsSync(file)) {
      const { data } = await sharp(file, { limitInputPixels: false }).extractChannel(0).raw({ depth: 'float' }).toBuffer({ resolveWithObject: true })
      const d = new Float32Array(data.buffer, data.byteOffset, data.length / 4), w = SIDE / m
      out = new Float32Array(w * w)
      for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { let s = 0; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) s += d[(y * m + j) * SIDE + x * m + i]; out[y * w + x] = s / m / m }
    } else console.warn(`No heights for ${tileName(top, left)}, so it's sea`)
    tiles.set(key, out); return out
  }
  async function reader([w, s, e, n], m) {
    const side = SIDE / m, per = N / m, have = {}
    for (let t = Math.ceil(n / 15) * 15; t > s; t -= 15) for (let l = Math.floor(w / 15) * 15; l < e; l += 15) have[`${t}_${l}`] = await tile(t, l, m)
    const cell = (X, Y) => { const a = have[`${-Math.floor(Y / side) * 15}_${Math.floor(X / side) * 15}`]; return a ? a[(Y - Math.floor(Y / side) * side) * side + (X - Math.floor(X / side) * side)] : -900 }
    return (lat, lon) => { const x = lon * per - 0.5, y = -lat * per - 0.5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v }
  }
  // ---- Natural Earth
  function shape(name) {
    if (lists.has(name)) return lists.get(name)
    const b = readFileSync(path.join(shapes, `${name}.shp`)), db = readFileSync(path.join(shapes, `${name}.dbf`)), list = []
    const head = db.readUInt16LE(8), size = db.readUInt16LE(10), cols = []
    for (let o = 32, at = 1; db[o] !== 13; o += 32) { cols.push([db.toString('latin1', o, o + 11).replace(/\0.*/s, '').toLowerCase(), at, db[o + 16]]); at += db[o + 16] }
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
    lists.set(name, list); return list
  }
  return { reader, shape }
}

// ---- soft noise, the same every time
const hash = (x, y) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) }
const cloud = (x, y) => noise(x, y) * 0.5 + noise(x * 2.1 + 9, y * 2.1 + 4) * 0.27 + noise(x * 4.3 + 2, y * 4.3 + 7) * 0.15 + noise(x * 8.7, y * 8.7) * 0.08

/** One picture, `W` by `H` units and `S` pixels to a unit. Each piece is a Piece from plane.ts placed in those units, and `side` says which one a spot
 *  belongs to. `quiet` lets the wall through everywhere, and `haze` in places. */
export async function paint({ from, W, H, S = 2, pieces, side = () => 0, quiet = 0.2, haze = () => 0, relief = 1, rank = 5, river = 1, soft = 0, lift = 1 }) {
  const w = Math.round(W * S), h = Math.round(H * S), out = Buffer.alloc(w * h * 3), { reader, shape } = from
  const z = new Float32Array(w * h).fill(-900), La = new Float32Array(w * h), Lo = new Float32Array(w * h), of = new Uint8Array(w * h), wet = new Uint8Array(w * h)
  const layer = (s) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${W} ${H}"><rect width="100%" height="100%"/>${s}</svg>`), { unlimited: true }).extractChannel(0).raw().toBuffer()
  for (const [q, p] of pieces.entries()) {
    let b = [180, 90, -180, -90]
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = (x + 0.5) / S, Y = (y + 0.5) / S, i = y * w + x; if (side(X, Y) !== q) continue
      const [a, l] = toEarth(X, Y, p); La[i] = a; Lo[i] = l; of[i] = q
      if (a < b[1]) b[1] = a; if (a > b[3]) b[3] = a; if (l < b[0]) b[0] = l; if (l > b[2]) b[2] = l
    }
    const km = 1 / p.scale / S, m = [1, 2, 3, 4, 6].reduce((a, c) => (km / 0.42 >= c ? c : a), 1), read = await reader(b, m)
    for (let i = 0; i < w * h; i++) if (of[i] === q && La[i]) z[i] = read(La[i], Lo[i])
    const near = (r) => { let u = [999, 999, -999, -999]; for (const [a, l] of r) { if (l < u[0]) u[0] = l; if (a < u[1]) u[1] = a; if (l > u[2]) u[2] = l; if (a > u[3]) u[3] = a } return u[0] < b[2] + 1 && u[2] > b[0] - 1 && u[1] < b[3] + 1 && u[3] > b[1] - 1 }
    const d = (l) => l.flatMap((s) => s.lines).filter(near).map((r) => `M${r.map(([a, o]) => toPlane(a, o, p).map((v) => v.toFixed(1)).join(' ')).join('L')}`).join('')
    const rivers = [...shape('ne_10m_rivers_lake_centerlines'), ...(p.id === 'america' ? shape('ne_10m_rivers_north_america') : [])].filter((r) => r.rank <= rank)
    const by = (lo, hi, sw) => `<path d="${d(rivers.filter((r) => r.rank > lo && r.rank <= hi))}" fill="none" stroke="#fff" stroke-width="${sw * river}" stroke-linejoin="round" stroke-linecap="round"/>`
    // A dam came after the family, so its river is drawn instead of its lake.
    const lakes = await layer(`<path d="${d(shape('ne_10m_lakes').filter((r) => r.rank <= rank + 2 && !/reservoir/i.test(r.kind)))}" fill="#fff" fill-rule="evenodd"/>`), streams = await layer(by(-1, 3, 1.5) + by(3, 6, 1) + by(6, 12, 0.7))
    const dry = await layer(`<path d="${d(shape('ne_10m_land').flatMap((s) => s.lines).map((r) => ({ lines: [r.map(([a, l]) => [a, clamp(l, p.lon0 - 75, p.lon0 + 75)])] })))}" fill="#fff" fill-rule="evenodd"/>`)
    for (let i = 0; i < w * h; i++) {
      if (of[i] !== q || side(((i % w) + 0.5) / S, (Math.floor(i / w) + 0.5) / S) !== q) continue
      // The fjords come from the heights. Farther south the low country behind the dikes is land, whatever its height says.
      const south = La[i] <= 54, land = south ? dry[i] > 127 && z[i] > -12 : z[i] > 0
      if (!land && z[i] > -1) z[i] = south && z[i] > 4 && dry[i] > 60 ? z[i] : -1
      if (land && z[i] < 1 && south) z[i] = 1
      if (lakes[i] > 110) z[i] = -6
      wet[i] = streams[i]
    }
  }
  // How far each spot is from the shore, both ways
  const reach = (is) => {
    const D = new Float32Array(w * h), g = 1.414; for (let i = 0; i < w * h; i++) D[i] = is(i) ? 0 : 1e6
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (x) D[i] = Math.min(D[i], D[i - 1] + 1); if (y) { D[i] = Math.min(D[i], D[i - w] + 1); if (x) D[i] = Math.min(D[i], D[i - w - 1] + g); if (x < w - 1) D[i] = Math.min(D[i], D[i - w + 1] + g) } }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (x < w - 1) D[i] = Math.min(D[i], D[i + 1] + 1); if (y < h - 1) { D[i] = Math.min(D[i], D[i + w] + 1); if (x) D[i] = Math.min(D[i], D[i + w - 1] + g); if (x < w - 1) D[i] = Math.min(D[i], D[i + w + 1] + g) } }
    return D
  }
  const toLand = reach((i) => z[i] > 0), toSea = reach((i) => z[i] <= 0)
  // The hills, softened a little so close land reads as painted and not as steps
  let hill = z.map((v) => (v > 0 ? v : 0)); const br = soft | 0
  for (let k = 0; k < (br ? 2 : 0); k++) for (const [step, len, rows] of [[1, w, h], [w, h, w]]) {
    const t = new Float32Array(w * h)
    for (let q = 0; q < rows; q++) { const o = step === 1 ? q * w : q; let s = 0; for (let i = -br; i <= br; i++) s += hill[o + clamp(i, 0, len - 1) * step]; for (let i = 0; i < len; i++) { t[o + i * step] = s / (2 * br + 1); s += hill[o + clamp(i + br + 1, 0, len - 1) * step] - hill[o + clamp(i - br, 0, len - 1) * step] } }
    hill = t
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, X = x / S, Y = y / S, lat = La[i], lon = Lo[i], q = of[i], p = pieces[q], usa = p.id === 'america'
    const n = cloud(X * 0.012 + q * 50, Y * 0.012), n2 = cloud(X * 0.05 + 7, Y * 0.05 + 3), grain = hash(x, y) - 0.5; let c
    if (z[i] <= 0) {
      const lake = z[i] === -6, D = toLand[i] / S, swell = cloud(X * 0.018 + Y * 0.006, Y * 0.05) - 0.5
      c = blend([70, 122, 136], [44, 86, 108], lake ? 0.15 : smooth(4, 70, D + swell * 26)); c = blend([150, 186, 186], c, smooth(0, lake ? 6 : 11, D + n2 * 3)); c = c.map((v) => v + swell * 20 + grain * 2)
    } else {
      const e = z[i], at = (a, b) => hill[clamp(b, 0, h - 1) * w + clamp(a, 0, w - 1)], slope = ((at(x + 1, y) - at(x - 1, y)) * 0.55 + (at(x, y + 1) - at(x, y - 1)) * 0.84) / (2000 / p.scale / S)
      // Green where it rains, tan in the dry west, moor and bare stone up high
      let g
      if (usa) { const rain = smooth(-101, -91, lon + (n - 0.5) * 7) * smooth(47, 37, lat + (n2 - 0.5) * 7), west = smooth(-97, -104, lon + (n - 0.5) * 6); g = blend(blend([232, 222, 188], [164, 176, 116], clamp(rain * 0.95 + (n2 - 0.5) * 0.4)), [222, 203, 160], west * 0.75); g = blend(g, [241, 234, 212], smooth(500, 1700, e) * 0.55) }
      else { const north = smooth(55, 59, lat); g = blend(blend([226, 221, 184], [166, 182, 124], clamp(0.65 + (n2 - 0.5) * 1.1)), [196, 190, 150], north * smooth(120, 700, e) * 0.8); g = blend(g, [243, 243, 238], north * smooth(750, 1350, e + (n2 - 0.5) * 400) * 0.95) }
      const s = clamp(slope * relief * (usa ? 1.7 : pieces.length > 1 ? 0.75 : 1.7) * lift, -1, 1), l = s > 0 ? 1 - s * 0.42 : 1 - s * 0.13
      c = g.map((v, j) => clamp(v * l + (s > 0 ? [0, 2, 8][j] * s : 0) + (n - 0.5) * 10 + grain * 4, 0, 255))
      if (wet[i]) c = blend(c, [92, 136, 146], (wet[i] / 255) * 0.8)
      const D = toSea[i] / S; if (D < 2.2) c = blend([246, 240, 214], c, smooth(0.2, 2.2, D) * 0.6 + 0.4)
    }
    c = blend(c, HAZE, clamp(quiet + (1 - quiet) * haze(X, Y, lat, lon, q)))
    const j = i * 3; out[j] = c[0]; out[j + 1] = c[1]; out[j + 2] = c[2]
  }
  return sharp(out, { raw: { width: w, height: h, channels: 3 } })
}
