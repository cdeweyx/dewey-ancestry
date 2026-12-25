// Keeps the ships on the water. water.png is the map's sheet of paper with the land in black, made from Natural Earth's public-domain shores,
// so it says nothing about the family. The lines themselves are in atlas.json, outside this repo.
//   node tools/places/water.mjs [--atlas <file>]       checks every ship's line in atlas.json, at every size of window
//   node tools/places/water.mjs --shapes <folder>      makes water.png again, from ne_10m_land and ne_10m_minor_islands
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { along, bends } from '../../app/src/views/places/lay.ts'
import { PAPER, PIECES, toPlane } from '../../app/src/views/places/plane.ts'
import { DATA } from '../site/data-folder.mjs'
import { meet } from './meet.mjs'

const S = 3, FILE = path.join(import.meta.dirname, 'water.png')
/** Close enough to the port a line starts or ends at, in paper units. A harbor is on the land. */
const PORT = 11

let sheet
const water = async () => (sheet ??= await sharp(FILE).greyscale().raw().toBuffer({ resolveWithObject: true }))
/** Where a line runs over land, on the paper. Nothing means it stays on the water. A line that says where it landed ends in a harbor too. */
export async function ashore(way, landed) {
  const { data, info } = await water(), all = bends(way), n = all.length * 120, end = way.at(-1), out = []
  for (let i = 0; i <= n; i++) {
    const [x, y] = along(all, i / n), near = (p) => Math.hypot(p[0] - x, p[1] - y) < PORT; if (near(way[0]) || (landed && near(end))) continue
    const a = Math.round(x * S), b = Math.round(y * S); if (a >= 0 && b >= 0 && a < info.width && b < info.height && data[(b * info.width + a) * info.channels] < 128) out.push([Math.round(x), Math.round(y)])
  }
  return out
}
/** Every line of every ship that runs over land, in words. */
export async function shipsAshore(atlas) {
  const out = []
  for (const v of atlas.voyages) for (const [size, line] of [['', v.line], [' in a smaller window', v.line?.narrow]]) {
    if (!line) continue
    for (const down of new Set([0, line.drop ?? 0])) { const at = await ashore(line.way.map(([x, y]) => [x, y + down]), v.landed); if (at.length) out.push(`${v.id}${size}${down ? `, ${down} lower` : ''}: over land at ${at[0].join(',')} to ${at.at(-1).join(',')}`) }
  }
  return out
}

async function make(folder) {
  const { sources } = await import('./paint.mjs'), { shape } = sources('', folder), side = (p) => {
    const d = ['ne_10m_land', 'ne_10m_minor_islands'].filter((n) => existsSync(path.join(folder, `${n}.shp`))).flatMap((n) => shape(n)).flatMap((s) => s.lines).filter((r) => r.some(([lat, lon]) => lat > 15 && lat < 75 && (p === PIECES.america ? lon < -35 && lon > -135 : lon > -35 && lon < 40)))
      .map((r) => `M${r.filter(([lat]) => lat > 5 && lat < 82).map(([lat, lon]) => toPlane(lat, lon, p).map((q) => q.toFixed(2)).join(' ')).join('L')}Z`).join('')
    return d
  }
  const edge = Array.from({ length: 91 }, (_, i) => `${meet(i * 10).toFixed(1)} ${i * 10}`), cut = (id, x) => `<clipPath id="${id}"><path d="M${x} 0L${edge.join('L')}L${x} 900Z"/></clipPath>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAPER.w * S}" height="${PAPER.h * S}" viewBox="0 0 ${PAPER.w} ${PAPER.h}"><defs>${cut('a', 0)}${cut('b', PAPER.w)}</defs><rect width="100%" height="100%" fill="#fff"/><g fill-rule="evenodd"><path clip-path="url(#a)" d="${side(PIECES.america)}"/><path clip-path="url(#b)" d="${side(PIECES.europe)}"/></g></svg>`
  await sharp(Buffer.from(svg), { unlimited: true }).greyscale().threshold(128).png({ palette: true, colours: 2, compressionLevel: 9 }).toFile(FILE)
}
if (import.meta.main) {
  const at = process.argv.indexOf('--shapes'); if (at > 0) await make(process.argv[at + 1])
  const mine = process.argv.indexOf('--atlas'), bad = await shipsAshore(JSON.parse(readFileSync(mine > 0 ? process.argv[mine + 1] : path.join(DATA, 'parts/views/places/atlas.json'), 'utf8')))
  console.log(bad.length ? bad.join('\n') : 'Every ship stays on the water'); if (bad.length) process.exitCode = 1
}
