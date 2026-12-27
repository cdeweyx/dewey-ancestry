// The map's folder and the folders made for one view go into a build from a list: which files, and which fields in them. A file or a field that isn't here stops the build.
import { constants, cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { crc32, inflateRawSync } from 'node:zlib'
import { each, either, num, onlyKnown, word, yes } from './known.mjs'
import { unlabeled } from './unsure.mjs'

const HERE = 'tools/site/folders.mjs', SURE = 'For the research. The site says how sure we are only with `unsure`', DRAWN = 'For tools/places, which draws the picture', SAMPLE = 'About the made-up file'
const sizes = { w: num, src: word }, land = { x: num, y: num, w: num, h: num, sizes, piece: DRAWN }
const said = { text: word, unsure: word, label: SURE }, chapter = { title: word, paragraphs: either(word, said), pictures: { find: word, caption: word, after: num } }
const shot = { id: word, say: word, full: yes, trim: num, at: num, list: num, round: num }, fits = { id: word, name: word, ends: word, is: word, within: num, close: word, same: num }
const way = { way: num, t: num, dy: num, drop: num, fade: num }, port = { name: word, at: num }, ship = { id: word, ship: word, year: num, unsure: word, people: word, pictures: word, label: SURE }

/** The files made for one view, and everything each may say. */
export const VIEWS = {
  artifacts: { 'index.json': {
    pages: each({ width: num, height: num, sizes, at: num, lines: num, white: num }),
    starts: each(num), leads: each(num), rows: each(num), lines: each(num), first: each(num), places: each(word), together: word,
  } },
  places: {
    'atlas.json': {
      areas: { ...fits, country: word, wide: yes, pictures: shot, circle: shot, spot: { x: num, y: num, side: word, wrap: yes, lean: num }, map: DRAWN, land: DRAWN, row: DRAWN, round: DRAWN },
      parts: { ...fits, area: word, at: num, around: yes, pictures: shot, circle: shot },
      voyages: { ...ship, line: { ...way, narrow: way }, from: port, to: port, landed: yes }, ships: ship,
      first: word, sides: each(word), cuts: each({ of: word, keep: num, short: num, lines: num }), sea: DRAWN,
    },
    'land.json': { map: land, close: each({ ...land, focus: num }), land: each(land), round: each(land), row: each(land) },
    'words.json': { places: each({ ...said, chapter }), moves: { from: word, to: word, words: word, unsure: word, people: word, label: SURE }, crossings: { ...said, chapter } },
  },
  timeline: { 'moments.json': {
    moments: { id: word, year: num, date: word, title: word, text: word, unsure: word, people: word, picture: word, place: word, source: word, short: { from: word, place: word }, show: word, whole: yes, look: num, phone: num, mark: num, small: true, label: SURE },
    madeUp: SAMPLE, note: SAMPLE,
  } },
}
const GROUND = { x0: num, x1: num, z0: num, z1: num, nx: num, nz: num, tu: num, ts: num, gut: num, n: num, idx: num, hw: num, hh: num, hs: num, land: { us: num, gb: num, no: num } }
/** The map's own files. The code is read by the checks for anything private, like the rest of the code. */
export const FLIGHT = {
  json: { 'first.json': { phone: word, computer: word }, 'ground.json': GROUND },
  names: /^(flight\.js|hosted-ok|[sn]\.woff2|first\.bin|hh\.bin|ink\d+(_m)?\.bin|(ink\d+|ao|col|hd|lit|sd)(_l)?\.webp|(hd_p|dep|sat)\.webp)$/,
  home: { 'd.woff2': "A typeface the map doesn't ask for any more" },
}

/** Why a packed file isn't one, or null when it is. It's what was packed and nothing else: no note at the start, and nothing after the end. */
function notPacked(b) {
  const no = "it isn't one of the map's packed files"; if (b.length < 18 || b[0] !== 0x1f || b[1] !== 0x8b || b[2] !== 8) return no
  if (b[3]) return 'it has a note at its start'
  try { const { buffer, engine } = inflateRawSync(b.subarray(10), { info: true }), end = 10 + engine.bytesWritten; if (end + 8 > b.length || b.readUInt32LE(end) !== crc32(buffer) || b.readUInt32LE(end + 4) !== buffer.length) return no; return end + 8 === b.length ? null : "something comes after what's packed in it" } catch { return no }
}
/** Why a file isn't what its name says, or null when it is. A picture may hold a picture and nothing written: no camera details, nobody's name. */
export function notItself(name, b) {
  if (name === 'hosted-ok') return b.length ? 'it has something in it. The mark for hosting is an empty file' : null
  const is = (at, s) => b.subarray(at, at + s.length).toString('latin1') === s
  if (name.endsWith('.webp')) {
    if (!is(0, 'RIFF') || !is(8, 'WEBP')) return "it isn't a WebP picture"
    let at = 12
    for (; at + 8 <= b.length; at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) & 1)) { const part = b.subarray(at, at + 4).toString('latin1'); if (!['VP8 ', 'VP8L', 'VP8X', 'ALPH'].includes(part)) return `it has "${part.trim()}" in it besides the picture` }
    return at === b.length ? null : 'something comes after the picture'
  }
  if (name.endsWith('.woff2')) return !is(0, 'wOF2') || b.length < 48 || b.readUInt32BE(8) > b.length ? "it isn't a typeface" : b.readUInt32BE(8) < b.length ? 'something comes after the typeface' : null
  if (name === 'first.bin') {
    // One file with a few others in it. What it says about them is written at its start.
    const wrong = []
    try { const n = b.readUInt32LE(0), head = JSON.parse(b.subarray(4, 4 + n).toString('utf8')); onlyKnown(head, { ground: GROUND, files: true }, 'its start', wrong, HERE); if (head.files.reduce((s, [, l]) => s + l, 4 + n) !== b.length) wrong.push("its parts don't add up to all of it")
      let at = 4 + n; for (const [part, l] of head.files) { const why = /\.(webp|bin)$/.test(part) ? notItself(part, b.subarray(at, at + l)) : "the site doesn't know it"; at += l; if (why) wrong.push(`it has ${part} in it, and ${why}`) } } catch { return "its start can't be read" }
    return wrong[0] ?? null
  }
  if (name.endsWith('.bin')) return notPacked(b)
  return null
}
const filesIn = (from) => readdirSync(from, { recursive: true, withFileTypes: true }).filter((e) => !e.isDirectory() && !e.name.startsWith('.')).map((e) => path.relative(from, path.join(e.parentPath, e.name))).sort()
/** Writes a folder under a name that changes with what's in it, since a browser keeps these files for good. */
function put({ from, out, name, files, json, stamp }) {
  const h = createHash('sha256').update(stamp(from)); for (const n of Object.keys(json).sort()) h.update(n).update(json[n])
  const folder = `parts/${name}-${h.digest('hex').slice(0, 10)}`
  mkdirSync(path.join(out, folder), { recursive: true })
  for (const n of files) cpSync(path.join(from, n), path.join(out, folder, n), { mode: constants.COPYFILE_FICLONE })
  for (const [n, text] of Object.entries(json)) writeFileSync(path.join(out, folder, n), text)
  return folder
}
const read = (f, wrong, at) => { try { return JSON.parse(readFileSync(f, 'utf8')) } catch { wrong.push(`${at} can't be read`); return null } }

/** Puts the map in a copy. Gives back its folder, and what was wrong. */
export function packFlight({ from, out, stamp }) {
  const wrong = [], json = {}, files = []
  for (const n of filesIn(from)) {
    if (Object.hasOwn(FLIGHT.home, n)) continue
    if (Object.hasOwn(FLIGHT.json, n)) { const x = read(path.join(from, n), wrong, `The map's ${n}`); if (x) json[n] = JSON.stringify(onlyKnown(x, FLIGHT.json[n], `The map's ${n}`, wrong, HERE)); continue }
    const why = FLIGHT.names.test(n) ? notItself(n, readFileSync(path.join(from, n))) : `the site doesn't know it. List it in ${HERE}`
    if (why) wrong.push(`The map has ${n}, and ${why}`); else files.push(n)
  }
  return { wrong, folder: wrong.length ? null : put({ from, out, name: 'flight', files, json, stamp }) }
}

/** Every picture a view's file asks for. */
const asked = (x, all = new Set()) => { if (Array.isArray(x)) x.forEach((v) => asked(v, all)); else if (x && typeof x === 'object') { if (Array.isArray(x.sizes)) for (const s of x.sizes) all.add(s?.src); Object.values(x).forEach((v) => asked(v, all)) } return all }
/** Puts a view's own files in a copy. `keep` takes out what stays on this Mac, and a picture only that asked for stays with it. `was` is each file as it's kept in the data folder. */
export function packView({ id, from, out, stamp, keep = (x) => x }) {
  const known = Object.hasOwn(VIEWS, id) ? VIEWS[id] : null, wrong = [], json = {}, was = {}, all = new Set(), goes = new Set(), there = filesIn(from)
  if (!known) return { wrong: [`There's a folder of files for ${id}, and the site doesn't know what they are. List them in ${HERE}`], was, folder: null }
  for (const n of there.filter((n) => Object.hasOwn(known, n))) {
    was[n] = read(path.join(from, n), wrong, `${id}/${n}`); if (!was[n]) continue
    const x = onlyKnown(unlabeled(was[n]), known[n], `${id}/${n}`, wrong, HERE), kept = keep(x)
    asked(x, all); asked(kept, goes); json[n] = JSON.stringify(kept)
  }
  const files = there.filter((n) => !Object.hasOwn(known, n)).filter((n) => {
    const why = n === 'hosted-ok' ? notItself(n, readFileSync(path.join(from, n))) : !all.has(n) ? `nothing in ${id} asks for it` : !/^[\w-]+\.webp$/.test(n) ? "it isn't a WebP picture" : notItself(n, readFileSync(path.join(from, n)))
    if (why) wrong.push(`${id} has ${n}, and ${why}`)
    return n === 'hosted-ok' || goes.has(n)
  })
  for (const n of all) if (!there.includes(n)) wrong.push(`${id} asks for ${n}, and it isn't there`)
  return { wrong, was, folder: wrong.length ? null : put({ from, out, name: `view_${id}`, files, json, stamp }) }
}
