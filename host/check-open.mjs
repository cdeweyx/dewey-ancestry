// The few files anybody can get carry a picture and nothing else: no author, place, date, software, thumbnail or note, and nothing after the end.
//   node host/check-open.mjs                          looks at src/open as it is; test.mjs runs the same check on what the door really sends
//   node host/check-open.mjs --real <data folder>     the ones going online: takes the real picture, icon and password page from its door/ folder, puts them in src/open, and stops on a plain stand-in
//   add --look to change nothing, and stop unless src/open already holds the real ones
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import path from 'node:path'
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
/** What's wrong with the password page that goes online. Its form has to be the plain page's, word for word. The page is in the data folder because it holds pictures, which git refuses. */
const PAGE = 'sign-in.html', PLAIN = path.join(import.meta.dirname, 'src/sign-in.html'), FORM = /<form[\s\S]*?<\/form>/
export function wrongWithPage(s) {
  const bad = [], plain = readFileSync(PLAIN, 'utf8'), is = (yes, what) => { if (yes) bad.push(`sign-in.html ${what}`) }, art = [...s.matchAll(/data:image\/(\w+);base64,([A-Za-z0-9+/=]+)/g)]
  is(s === plain || /stand-in/i.test(s), 'is the plain stand-in'); is(!FORM.test(s) || s.match(FORM)[0] !== plain.match(FORM)[0], "doesn't have the same form as the plain page"); is(s.split('{{note}}').length !== 2, 'needs {{note}} once'); is(/<script|javascript:|\son\w+\s*=/i.test(s), 'has a script in it')
  is(Buffer.byteLength(s) > 150_000, 'is over 150 KB'); is(/url\(\s*["']?(?!["']?data:)/i.test(s) || [...s.matchAll(/<(?:link|img|iframe)\b[^>]*?(?:href|src)="([^"]*)"/g)].some(([, u]) => !u.startsWith('data:') && u !== '/apple-touch-icon.png'), 'asks for a file the door refuses')
  is(art.some(([, k, b]) => k !== 'webp' || /EXIF|XMP |ICCP/.test(Buffer.from(b, 'base64').toString('latin1'))), 'has a picture in it with hidden details, or one that is not WebP')
  return bad
}
/** A stand-in is one flat color, however it was saved. Real art has other colors in it. The share of the picture that isn't its commonest color. */
async function drawn(b) {
  const sharp = createRequire(path.join(process.env.REPO ?? path.join(import.meta.dirname, '..'), 'package.json'))('sharp'), { data, info } = await sharp(b).flatten({ background: '#fff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  const n = info.channels, by = new Map(); for (let i = 0; i < data.length; i += n) { const k = (data[i] >> 3) << 10 | (data[i + 1] >> 3) << 5 | data[i + 2] >> 3; by.set(k, (by.get(k) ?? 0) + 1) }
  const k = [...by].sort((x, y) => y[1] - x[1])[0][0], c = [k >> 10, (k >> 5) & 31, k & 31].map((v) => v * 8 + 4); let other = 0
  for (let i = 0; i < data.length; i += n) if (c.some((v, j) => Math.abs(data[i + j] - v) > 20)) other++
  return other / (data.length / n)
}
/** Everything that has to be true of the open files before a door goes online. `look` changes nothing. */
export async function real(data, look = false) {
  const from = path.join(data, 'door'), to = path.join(import.meta.dirname, 'src/open'), bad = [], got = new Map()
  for (const n of Object.keys(WANT)) {
    const f = path.join(from, n); if (!existsSync(f)) { bad.push(`the real ${n} isn't in the data folder's door/`); continue }
    const b = readFileSync(f), w = wrongWith(n, b); bad.push(...w.map((x) => `${n}: ${x}`)); if (w.length) continue
    const share = await drawn(b); if (share < 0.02) bad.push(`${n} is a plain stand-in: ${(share * 100).toFixed(1)}% of it is any other color`); else got.set(n, b)
  }
  const f = path.join(from, PAGE); if (!existsSync(f)) bad.push(`the real ${PAGE} isn't in the data folder's door/`); else { const b = readFileSync(f), w = wrongWithPage(b.toString('utf8')); bad.push(...w); if (!w.length) got.set(PAGE, b) }
  if (!bad.length && !look) { mkdirSync(to, { recursive: true }); for (const [n, b] of got) writeFileSync(path.join(to, n), b) }
  const here = existsSync(to) ? readdirSync(to) : []
  for (const [n, b] of got) if (!bad.length || look) { if (!here.includes(n) || !readFileSync(path.join(to, n)).equals(b)) bad.push(`src/open/${n} isn't the real one`) }
  for (const n of here) if (!WANT[n] && n !== PAGE) bad.push(`src/open/${n} doesn't belong there`)
  return bad
}
if (import.meta.main) {
  const D = path.join(import.meta.dirname, 'src/open'), at = process.argv.indexOf('--real')
  let bad; if (at > 0) bad = await real(process.argv[at + 1], process.argv.includes('--look'))
  else { const here = existsSync(D) ? readdirSync(D) : []; bad = [...here.filter((n) => n !== PAGE).flatMap((n) => wrongWith(n, readFileSync(path.join(D, n))).map((x) => `${n}: ${x}`)), ...[...Object.keys(WANT), PAGE].filter((n) => !here.includes(n)).map((n) => `${n} is missing`)] }
  for (const x of bad) console.log('WRONG', x); console.log(bad.length ? 'STOP' : at > 0 ? 'the real page, picture and icon are in the door, with nothing hidden in them' : 'the open files are a picture and nothing else'); process.exit(bad.length ? 1 : 0)
}
