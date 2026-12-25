// The few files anybody can get carry a picture and nothing else: no author, place, date, software, thumbnail or note, and nothing after the end.
//   node host/check-open.mjs            checks src/open; test.mjs runs the same check on what the door really sends
import { readFileSync, readdirSync } from 'node:fs'; import path from 'node:path'
export const WANT = { 'share.jpg': { w: 1200, h: 630, most: 300_000 }, 'apple-touch-icon.png': { w: 180, h: 180, most: 60_000 } }
/** What's wrong with one file's bytes. Every part has to be on the short list a plain picture needs. */
export function wrongWith(name, b) {
  const bad = [], want = WANT[name]; let w = 0, h = 0
  if (!want) return [`${name} isn't one of the open files`]
  if (b.length > want.most) bad.push(`${b.length} bytes, over ${want.most}`)
  if (name.endsWith('.jpg')) {
    if (b[0] !== 0xff || b[1] !== 0xd8) return ['not a JPEG']
    for (let i = 2; ;) {
      if (b[i] !== 0xff || i + 4 > b.length) { bad.push('broken'); break }
      const m = b[i + 1], n = b.readUInt16BE(i + 2)
      if (m === 0xe0) { if (b.toString('latin1', i + 4, i + 9) !== 'JFIF\0' || n !== 16) bad.push('more than the plain opening block') }
      else if (m === 0xc0 || m === 0xc2) { h = b.readUInt16BE(i + 5); w = b.readUInt16BE(i + 7) }
      else if (![0xdb, 0xc4, 0xda, 0xdd].includes(m)) bad.push(m === 0xfe ? 'a written note' : m >= 0xe1 && m <= 0xef ? `hidden details (block ${m - 0xe0})` : `an unknown block ${m.toString(16)}`)
      i += 2 + n
      if (m === 0xda) { while (i < b.length - 1 && !(b[i] === 0xff && b[i + 1] !== 0 && !(b[i + 1] >= 0xd0 && b[i + 1] <= 0xd7))) i++; if (b[i + 1] === 0xd9) { if (i + 2 !== b.length) bad.push('something after the end'); break } }
    }
  } else {
    if (b.toString('latin1', 1, 4) !== 'PNG') return ['not a PNG']
    for (let i = 8; ;) {
      if (i + 12 > b.length) { bad.push('broken'); break }
      const n = b.readUInt32BE(i), k = b.toString('latin1', i + 4, i + 8)
      if (k === 'IHDR') { w = b.readUInt32BE(i + 8); h = b.readUInt32BE(i + 12) } else if (!['PLTE', 'tRNS', 'IDAT', 'IEND', 'sRGB', 'gAMA', 'pHYs'].includes(k)) bad.push(`hidden details (${k})`)
      i += 12 + n; if (k === 'IEND') { if (i !== b.length) bad.push('something after the end'); break }
    }
  }
  if (w !== want.w || h !== want.h) bad.push(`${w}x${h}, not ${want.w}x${want.h}`)
  return bad
}
if (import.meta.main) {
  const D = path.join(import.meta.dirname, 'src/open'), here = readdirSync(D), bad = [...here.flatMap((n) => wrongWith(n, readFileSync(path.join(D, n))).map((x) => `${n}: ${x}`)), ...Object.keys(WANT).filter((n) => !here.includes(n)).map((n) => `${n} is missing`)]
  for (const x of bad) console.log('WRONG', x); console.log(bad.length ? 'STOP' : `${here.length} open files: a picture and nothing else`); process.exit(bad.length ? 1 : 0)
}
