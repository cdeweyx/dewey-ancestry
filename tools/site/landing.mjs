// The landing goes into a build from a list of what it may hold, the way the family file does, so a field nobody has looked at stops the build
// instead of riding along unseen. The list of towns is written again from `ENTRY`, and a town's own files may hold numbers and pictures and no words.
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { runInNewContext } from 'node:vm'

const SURE = "For the research. The site says how sure we are only with `unsure`"
const said = { text: true, source: true, unsure: true, label: SURE }
/** The town's name as it's drawn on the ground. This `label` is a drawing, and nothing to do with how sure we are. */
const drawn = { text: true, at: true, lay: { px: true, rect: true, text: { t: true, x: true, z: true, w: true, h: true, red: true } } }
const looks = { lite: true, at: true, floor: true, top: true, low: true, near: true, ring: true, tilt: true, yaw: true, label: drawn }
/** Everything one person's town may say. `true` goes in as it is, and a sentence is why a field stays home. */
export const ENTRY = {
  v: true, level: true, place: true, dir: true, years: true,
  town: { name: true, lat: true, lon: true, close: true },
  view: { ...looks, phone: looks },
  words: { land: said, landOlder: said, card: said, maps: { tick: true, text: true }, credit: true, ink: { title: true, note: true }, buttons: { page: true, ink: true } },
  page: { what: true, scan: { src: true, px: true, name: true, edge: true, spot: { right: true, soft: true, y0: true, y1: true, fade: true } } },
}
const flat = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (Array.isArray(v) && v.every(flat))

/** The same towns with only what `ENTRY` lets through, and what was wrong with them. */
export function cleanLandings(list) {
  const wrong = []
  const clean = (x, known, at) => {
    if (Array.isArray(x)) return x.map((v, i) => clean(v, known, `${at}[${i}]`))
    if (!x || typeof x !== 'object') { wrong.push(`${at} should have parts, and it's a plain value`); return null }
    const out = {}
    for (const [k, v] of Object.entries(x)) {
      if (!Object.hasOwn(known, k)) wrong.push(`${at}.${k} is a field the site doesn't know. List it in tools/site/landing.mjs, or say there why it stays home`)
      else if (known[k] === true) { if (flat(v)) out[k] = v; else wrong.push(`${at}.${k} has parts the site doesn't know`) }
      else if (typeof known[k] === 'object') out[k] = clean(v, known[k], `${at}.${k}`)
    }
    return out
  }
  const towns = Object.fromEntries(Object.entries(list).map(([id, x]) => [id, clean(x, ENTRY, `The town for ${id}`)]))
  for (const [id, x] of Object.entries(towns)) if (!/^places\/[a-z0-9-]+\/?$/.test(x?.dir ?? '')) wrong.push(`The town for ${id} doesn't say which folder it's in`)
  return { towns, wrong }
}

/** The landing's own list is a script, so it opens from a file too. Run it on its own and read what it registers. */
export function readLandings(dir) {
  const file = path.join(dir, 'index.js')
  if (!existsSync(file)) return {}
  let list = {}
  const box = { LANDINGS: (v) => { list = v } }
  box.window = box
  runInNewContext(readFileSync(file, 'utf8'), box, { timeout: 1000 })
  return JSON.parse(JSON.stringify(list))
}

// A town's files are one call each, with numbers and pictures in it.
const LAYERS = ['facts', 'far', 'near', 'wide', 'older', 'card'], TILE = /^card\/\d+_\d+_\d+\.js$/
const KEYS = new Set('sets roads streets creeks runs houses town main lat lon soft wide err moved of at quiet mk b mb lo hi h s m d e f w t n dir'.split(' '))
const PICTURE = /^UklGR[A-Za-z0-9+/]+=*$/ // WebP, the only kind they use
/** Why this isn't one of a town's own files, or null when it is one: any word in it that isn't a name the landing's code asks for. */
export function notATown(text) {
  let odd = null
  const bare = text.replace(/(["'])([^"']*)\1(\s*:)?/g, (_, q, s, key) => { if (!(key ? KEYS.has(s) : LAYERS.includes(s) || s === 'card/' || PICTURE.test(s))) odd ??= s; return key ? ' ' : '0' })
  const left = odd ?? /[^\s\d[\]{}(),.:;+eE-]+/.exec(bare.replace(/^\s*(?:LAND|PAGE|TILE)\(/, '(').replace(/\b(?:null|true|false)\b/g, '0'))?.[0]
  return left == null ? null : `it has "${left.slice(0, 40)}"`
}

/** Writes the landing for the people in this copy: its code, its list written again, and the towns they need. Gives back its folder and its list, or null when nobody here has one. */
export function packLanding({ from, out, ids, stamp }) {
  const { towns, wrong } = cleanLandings(Object.fromEntries(Object.entries(readLandings(from)).filter(([id]) => ids.has(id))))
  const list = `LANDINGS(${JSON.stringify(towns)})\n`, dirs = [...new Set(Object.values(towns).map((x) => String(x?.dir ?? '').replace(/\/$/, '')))].filter(Boolean).sort()
  if (!Object.keys(towns).length) return { folder: null, towns, wrong }
  const files = []
  for (const n of readdirSync(from)) if (!n.startsWith('.') && !['index.js', 'landing.js', 'open.js', 'hosted-ok', 'places'].includes(n)) wrong.push(`The landing has a file the site doesn't know: ${n}`)
  for (const n of ['landing.js', 'open.js', 'hosted-ok']) if (existsSync(path.join(from, n))) files.push(n)
  for (const d of wrong.length ? [] : dirs) {
    if (!existsSync(path.join(from, d))) { wrong.push(`The landing's list asks for ${d}, and it isn't there`); continue }
    for (const e of readdirSync(path.join(from, d), { recursive: true, withFileTypes: true })) {
      const n = path.relative(path.join(from, d), path.join(e.parentPath, e.name)), own = n.replace(/^lite\//, '')
      if (e.isDirectory() || e.name.startsWith('.')) continue
      const why = !(TILE.test(own) || LAYERS.includes(own.replace(/\.js$/, ''))) || !own.endsWith('.js') ? "the site doesn't know it" : notATown(readFileSync(path.join(from, d, n), 'utf8'))
      if (why) wrong.push(`${d}/${n} isn't a town's own numbers and pictures: ${why}`)
      files.push(`${d}/${n}`)
    }
  }
  // The folder's name changes with what's in it, and that includes the list as it's written here. A browser keeps these files for good.
  const folder = `parts/landing-${createHash('sha256').update(stamp(from)).update(list).digest('hex').slice(0, 10)}`
  if (!wrong.length) {
    for (const n of files) cpSync(path.join(from, n), path.join(out, folder, n), { recursive: true })
    mkdirSync(path.join(out, folder), { recursive: true }); writeFileSync(path.join(out, folder, 'index.js'), list)
  }
  return { folder, towns, wrong }
}
