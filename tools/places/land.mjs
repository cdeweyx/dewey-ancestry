// Makes the pictures of the land for the Places view, from two public-domain sources: NOAA's ETOPO 2022 heights and Natural Earth's shores,
// rivers and lakes. Both are downloaded as whole files, so no request says where the family lived. The site only ever loads the results.
//   heights: https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/15s/15s_surface_elev_gtif (N30 to N75, W135 to E000)
//   shapes: https://naciscdn.org/naturalearth/10m (physical and cultural)
//   node tools/places/land.mjs --heights <folder of ETOPO 15s surface tiles> --shapes <folder of Natural Earth .shp and .dbf> [--only id,kind] [--to folder]
// "map" is the one picture the computer's map is. For each place in atlas.json, "close" is what the map moves in to, from its `map`, "land" is the
// place's own picture and "round" is the one in a circle.
// outlines.mjs draws the small ones in the list.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { PIECES, toPlane } from '../../app/src/views/places/plane.ts'
import { DATA } from '../site/data-folder.mjs'
import { paint, smooth, sources } from './paint.mjs'

const { values: v } = parseArgs({ options: { heights: { type: 'string' }, shapes: { type: 'string' }, only: { type: 'string' }, to: { type: 'string' } } })
const home = path.join(DATA, 'parts/views/places'), out = path.resolve(v.to ?? home), only = v.only?.split(','), from = sources(v.heights, v.shapes)
const atlas = JSON.parse(readFileSync(path.join(home, 'atlas.json'), 'utf8'))
mkdirSync(out, { recursive: true })
const round2 = (n) => Math.round(n * 100) / 100
/** The picture in every size it's needed, and where it sits on the paper. */
async function keep(id, art, box, widths, quality) {
  const sizes = []
  for (const w of widths) { const src = `${id}-${w}.webp`; await art.clone().resize({ width: w }).webp({ quality, effort: 5 }).toFile(path.join(out, src)); sizes.push({ w, src }) }
  console.log(id, sizes.map((s) => s.src).join(' '))
  return { x: round2(box.x), y: round2(box.y), w: round2(box.w), h: round2(box.h), sizes }
}

// ---- the whole map. It runs on past every edge of the paper, so any window is full of it.
const ALL = { x: -360, y: -230, w: 2160, h: 1360 }
/** Where the two pieces meet, from the top: how far down, and how far across. A smooth line through these. */
const MEET = [[-240, 1010], [-40, 990], [100, 978], [210, 962], [330, 916], [450, 816], [550, 760], [650, 728], [760, 706], [940, 690], [1140, 676]]
const meet = (y) => {
  let i = 0; while (i < MEET.length - 2 && y > MEET[i + 1][0]) i++
  const g = (j) => { const a = MEET[Math.max(0, j - 1)], b = MEET[Math.min(MEET.length - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) }
  const [a, b] = [MEET[i], MEET[i + 1]], h = b[0] - a[0], t = (y - a[0]) / h, t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * g(i) + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * g(i + 1)
}
const moved = (p, dx, dy, k = 1) => ({ ...p, scale: p.scale * k, x: (p.x - dx) * k, y: (p.y - dy) * k })
async function whole() {
  const S = 2, art = await paint({
    from, W: ALL.w, H: ALL.h, S, pieces: [moved(PIECES.america, ALL.x, ALL.y), moved(PIECES.europe, ALL.x, ALL.y)], side: (x, y) => (x + ALL.x < meet(y + ALL.y) ? 0 : 1),
    // Nobody lived north of the lakes or east of Norway. The ocean between the pieces is a wide, dim haze that's gone by the open water, where the map says it's shortened.
    haze: (x, y, lat, lon, q) => { const far = q ? Math.max(smooth(9.5, 14.6, lon), smooth(65, 70, lat) * 0.92) : smooth(47.5, 53, lat) * 0.92, d = (x + ALL.x - meet(y + ALL.y)) / 36; return 1 - (1 - far) * (1 - 0.6 * Math.exp(-d * d) * (1 - smooth(560, 700, y + ALL.y))) },
  })
  return keep('map', art, ALL, [1440, 2160, 3240, 4320], 72)
}

// ---- a place up close. `km` is how much of it has to fit beside its page, and the picture runs on well past that.
const spot = (at) => ({ p: at[1] < -35 ? PIECES.america : PIECES.europe, at: toPlane(...at) })
async function close(id, { at, km }) {
  const { p, at: [x, y] } = spot(at), unit = (km * p.scale) / 870, box = { x: x - 652 * unit, y: y - 582 * unit, w: 1840 * unit, h: 1160 * unit }, S = 2880 / 1840, px = p.scale / unit
  const made = await keep(`close-${id}`, await paint({ from, W: 1840, H: 1160, S, pieces: [moved(p, box.x, box.y, 1 / unit)], rank: 12, river: 2.2, relief: 1.5, soft: Math.min(4, Math.round(px * 0.5)), lift: p.id === 'america' ? (km < 300 ? 2.4 : 1.4) : 1 }), box, [1440, 2880], 70)
  return { ...made, focus: [x, y, 870 * unit, 626 * unit].map(round2) }
}
/** One place's own picture, cut to a shape. */
async function cut(kind, id, { at, km }, w, h, widths) {
  const { p, at: [x, y] } = spot(at), unit = (km * p.scale) / w, box = { x: x - (w / 2) * unit, y: y - (h / 2) * unit, w: w * unit, h: h * unit }, px = w / km
  const art = await paint({ from, W: w, H: h, S: 1, pieces: [moved(p, box.x, box.y, 1 / unit)], quiet: kind === 'round' ? 0 : undefined, rank: 12, river: w / 300, relief: 1.4, soft: Math.max(1, Math.round(px * 0.35)), lift: p.id === 'america' ? (km < 100 ? 3 : km < 200 ? 2.2 : 1.6) : km < 70 ? 2.2 : 1 })
  // A small circle needs stronger color to read beside the photographs.
  return keep(`${kind}-${id}`, kind === 'round' ? art.modulate({ saturation: 1.3, brightness: 0.95 }).linear(1.1, -12) : art, box, widths, 80)
}
const file = path.join(out, 'land.json'), was = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, land = { map: was.map?.sizes ? was.map : null, close: was.close ?? {}, land: was.round ? was.land : {}, round: was.round ?? {} }
const wanted = (kind, id) => !only || only.includes(kind) || only.includes(id)
if (wanted('map')) land.map = await whole()
for (const a of atlas.areas) {
  if (a.map && wanted('close', a.id)) land.close[a.id] = await close(a.id, a.map)
  if (a.land && wanted('land', a.id)) land.land[a.id] = await cut('land', a.id, a.land, 1200, 750, [480, 1200])
  if (a.round && wanted('round', a.id)) land.round[a.id] = await cut('round', a.id, a.round, 360, 360, [160, 360])
}
// Two runs can share the work, so the list is made from what's there now with this run's own on top.
const now = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
if (now.round) for (const kind of ['close', 'land', 'round']) land[kind] = { ...now[kind], ...Object.fromEntries(Object.entries(land[kind]).filter(([id]) => wanted(kind, id))) }
if (!wanted('map') && now.map?.sizes) land.map = now.map
land.row = now.row ?? {}
writeFileSync(file, JSON.stringify(land))
if (!only) { const used = new Set([land.map, ...['close', 'land', 'round', 'row'].flatMap((k) => Object.values(land[k]))].flatMap((l) => l.sizes.map((s) => s.src))); for (const f of readdirSync(out)) if (/^(map|base|close|land|round|row)-.*\.webp$/.test(f) && !used.has(f)) rmSync(path.join(out, f)) }
