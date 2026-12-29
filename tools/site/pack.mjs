// Puts one site together: the built app, the family, the pictures, the flight and the landing.
//   node tools/site/pack.mjs --sample            the made-up Merrows, into build/sample
//   node tools/site/pack.mjs --family            the real family, into the data folder (never into this repo)
//   node tools/site/pack.mjs --family --hosted   the same, without anything marked "this Mac only"
import { createHash } from 'node:crypto'
import { constants, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'
import { DATA, REPO } from './data-folder.mjs'
import { packChapters, readChapters } from './chapters.mjs'
import { checkCuts, cutParts, sourcesOf } from './cuts.mjs'
import { lostCouples, marriedOn } from './couples.mjs'
import { cutOuts, ruled } from '../artifacts/which-pages.mjs'
import { unknownFields } from './fields.mjs'
import { readCredits } from './credits.mjs'
import { behindDoor, listFirst, nameFirst, tooHeavy } from './first-visit.mjs'
import { repeats } from './same.mjs'
import { changed, stampNow, STILLS } from '../still/stamp.mjs'
import { without } from '../still/kinds.mjs'
import { packLanding } from './landing.mjs'
import { notItself, packFlight, packView } from './folders.mjs'
import { notesIn } from './shown.mjs'
import { split } from './split.mjs'
import { packFilm } from './film.mjs'
import { packSteps } from './story.mjs'
import { livingIn, note, unsureWrong } from './unsure.mjs'
import { fingerprint, verify } from './verify.mjs'
import { recordWeds } from '../../app/src/data/wed.ts'

const KINDS = ['Photo', 'Record', 'From the time', 'Drawing']
const HOSTED = 'hosted too', MAC = 'this Mac only'
/** Whether one file may leave this Mac. It needs its own plain yes: no mark is a no, and so is any `hosting` hold beside a yes. */
const goesUp = (x) => x?.where === HOSTED && !('hosting' in x), markOf = (x) => (goesUp(x) ? HOSTED : MAC)
const WIDTHS = [240, 480, 720, 1000, 1600, 4000]
/** Whether a rights note leaves it open who owns a picture, or says to keep it home. Nothing like that goes up, whatever its mark says.
 * The one answer to a picture somebody else owns is a note that the family chose to show it on the private site. */
const CHOSEN = /\bowns (?:it|the picture)\. \w+ chose to show it on the private site\b/i
export const unsettled = (rights) => !str(rights) || /unclear|unchecked|not (?:yet )?(?:been )?(?:checked|stated|known|sure)|(?:isn|aren|haven|hasn|wasn)['’]t (?:been )?(?:checked|stated|clear)|on this mac|ask before|\bowns (?:it|the picture)\b/i.test(str(rights).replace(/^No known restrictions/i, 'Free to use').replace(CHOSEN, 'chosen'))
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const str = (v) => (typeof v === 'string' ? v.trim() : '')

/** The family's own words for a husband or wife, by their id. Only for somebody who's in `spouses`, and never an empty one. */
const spouseSays = (p) => { const said = Object.entries(p.spouseSays ?? {}).flatMap(([id, w]) => (str(w) && (p.spouses ?? []).includes(id) ? [[id, str(w)]] : [])); return said.length ? { spouseSays: Object.fromEntries(said) } : {} }
/** One person, with only the fields the site uses (fields.mjs has the list). The research's own labels, like "Probably", stay behind. No name in the file means an unnamed place in the family. */
export function cleanPerson(p) {
  const parents = (p.parents ?? []).slice(0, 4).map((q) => ({ role: q.role, id: q.id ?? null, ...(q.why ? { why: str(q.why) } : {}), ...note(q), ...Object.fromEntries(['record', 'held', 'says'].filter((k) => str(q[k]) && !(k === 'held' && /\bnot (held|opened)\b/i.test(q[k]))).map((k) => [k, str(q[k])])) }))
  const living = p.living !== false
  const none = living ? 'Living' : 'Name not known'
  const name = p.name?.full ? { full: str(p.name.full), short: str(p.name.short) || str(p.name.full), first: str(p.name.first), last: str(p.name.last), known: p.name.known !== false } : { full: none, short: none, first: none, last: '', known: false }
  const when = (w) => (w ? { year: w.year, about: !!w.about, text: str(w.text) || String(w.year), ...(w.source ? { source: str(w.source) } : {}), ...note(w) } : null)
  const line = (l) => ({ text: str(l.text), source: str(l.source), year: l.year ?? null, ...note(l) })
  return {
    id: p.id, living, back: p.back ?? null, relation: str(p.relation), parents, name, spouses: p.spouses ?? [], ...spouseSays(p), children: p.children ?? [], ...(p.own_name?.full ? { ownName: str(p.own_name.short) || str(p.own_name.full) } : {}),
    born: when(p.born), died: when(p.died),
    places: (p.places ?? []).map((s) => ({ kind: s.kind, year: s.year ?? null, until: s.until ?? null, about: !!s.about, name: str(s.name), lat: s.lat ?? null, lon: s.lon ?? null, close: s.close ?? null, ...note(s) })),
    proof: p.proof ? { level: p.proof.level } : null,
    story: str(p.story?.text) ? line({ ...p.story, year: null }) : null,
    lines: (p.lines ?? []).filter((l) => str(l.text)).map(line),
    ...(p.enslaved?.length ? { enslaved: p.enslaved.map((e) => ({ name: str(e.name), says: str(e.says) })) } : {}),
    ...(p.spelled?.length ? { spelled: p.spelled.map(str) } : {}),
  }
}
const findFile = (dirs, f, id) => { const at = path.resolve(dirs.finds, f); if (!at.startsWith(path.resolve(dirs.finds, 'ready') + path.sep)) throw new Error(`A picture in the finds list isn't in the ready folder (item ${id})`); return at }
/** Each census page with its title. The year is the page's own, since one part can hold pages from two of them. */
export function censusTitles(pages, year) {
  const seen = new Set()
  return pages.map((g) => { const y = g.year ?? Number(/census-(1[5-9]\d\d)/.exec(g.id)?.[1] ?? year), next = seen.has(y); seen.add(y); return [g, `The ${y} census${next ? ', the next page' : ''}`] })
}
/** Every file that stays on this Mac, straight from the family file and the finds list and before any picture is swapped for another, so
 * the last check doesn't lean on how the site was put together. */
export function heldFiles(people, finds, dirs) {
  const out = new Set(), hold = (dir, x, ...files) => { if (!goesUp(x)) for (const f of files) if (typeof f === 'string') out.add(path.resolve(dir, f)) }
  for (const p of people) { const f = p.photo; if (f) { hold(dirs.photos, f, f.file, f.full, f.together); for (const x of f.more ?? []) hold(dirs.photos, x, x.file) } for (const g of p.pages ?? []) hold(dirs.photos, g, g.file) }
  for (const x of finds?.items ?? []) hold(dirs.finds, x, x.file, x.face)
  for (const x of finds?.sections ?? []) for (const y of [...(x.named ?? []), ...(x.census?.pages ?? [])]) hold(dirs.finds, goesUp(x) ? y : null, y.file)
  return [...out].filter((f) => existsSync(f))
}
/** Every picture we may show, from the family file and the finds list, in one shape. */
export async function listPictures(people, finds, dirs, off = [], hosted = false) {
  const all = []
  const byId = new Map(people.map((p) => [p.id, p]))
  const together = new Map()
  for (const p of people) {
    const f = p.photo
    if (f?.file) {
      const shared = { people: [p.id], source: str(f.source), url: null, zoom: null, reads: '' }
      const one = (x, file, id, face) => ({ ...shared, from: path.join(dirs.photos, file), face, id, kind: x.kind ?? 'Photo', title: '', caption: str(x.caption), why: str(x.why), year: x.year ?? null, about: !!x.about, source: str(x.source) || str(f.source), ...note(x), where: markOf(x) })
      all.push(one(f, f.full ?? f.file, `face-${p.id}`, path.join(dirs.photos, f.file)))
      for (const [i, x] of (f.more ?? []).entries()) all.push(one(x, x.file, `more-${p.id}-${i}`, null))
      if (f.together) together.set(f.together, [...(together.get(f.together) ?? []), p])
    }
    for (const [i, g] of (p.pages ?? []).entries()) if (g.free) all.push({ from: path.join(dirs.photos, g.file), face: null, id: `page-${p.id}-${i}`, kind: 'Record', people: [p.id], title: str(g.what), caption: str(g.shows), why: '', source: str(g.from), url: null, year: g.year ?? null, about: false, zoom: g.zoom ?? null, reads: str(g.reads), ...note(g), where: markOf(g) })
  }
  for (const [file, ps] of together) {
    const f = ps[0].photo
    all.push({ from: path.join(dirs.photos, file), face: null, id: `with-${ps.map((p) => p.id).join('-')}`, kind: 'Photo', people: ps.map((p) => p.id), title: 'The whole picture', caption: `${ps.map((p) => p.name.short).join(' and ')}, in one picture.`, why: str(f.why), ...note(f), trim: true, source: str(f.source), url: null, year: f.year ?? null, about: !!f.about, zoom: null, reads: '', where: ps.every((p) => goesUp(p.photo)) ? HOSTED : MAC })
  }
  const inReady = (f, id) => findFile(dirs, f, id)
  const found = (finds?.items ?? []).map((x) => {
    if (!KINDS.includes(x.kind)) throw new Error(`Item ${x.id} has a kind we don't use`)
    return { from: inReady(x.file, x.id), face: typeof x.face === 'string' && x.kind === 'Photo' && x.people?.length === 1 ? inReady(x.face, x.id) : null, id: x.id, /* somebody who only stands for the time is nobody's portrait */ kind: x.kind === 'Photo' && x.label === 'From the time' ? 'From the time' : x.kind, people: x.people ?? [], title: str(x.title), caption: str(x.caption), ...(x.alt ? { alt: str(x.alt) } : {}), why: str(x.why), ...note(x), missing: str(x.missing), source: credit(x), ...licenseOf(x.rights), url: x.url ?? null, year: x.year ?? null, about: !!x.about, zoom: x.zoom ?? null, reads: str(x.reads), ...(x.wall === false ? { wall: false } : {}), ...(x.artifacts === false ? { artifacts: false } : {}), where: markOf(x) }
  })
  const stem = (f) => path.basename(f).replace(/\.[^.]*$/, '')
  const pulled = new Set([...off, ...(finds?.pulled ?? [])].map(String))
  // The same photo can come from both files, or one can be cut from the other. The finds list says more about it, so it wins there.
  // Any other photo in the family file stays, and stays first: it's the face they picked.
  const alone = (x) => x.kind === 'Photo' && x.people.length === 1
  const again = await repeats(all.filter(alone), found.filter(alone))
  // A found picture of a couple takes the place of the small cut-outs of each of them. Each keeps their cut-out as the round
  // face, and pressing it opens the whole picture. A cut-out that stays on this Mac isn't a face in the hosted copy, whatever the picture's own mark.
  const cut = new Map(all.filter((x) => x.id.startsWith('face-')).map((x) => [x.people[0], x]))
  const couples = new Set()
  const key = (ids) => [...ids].sort().join()
  const cards = new Set()
  const same = (x, id) => { const t = byId.get(id)?.photo?.together; return !t || key(together.get(t).map((p) => p.id)) === key(x.people) }
  const finds2 = found.flatMap((x) => {
    if (x.kind !== 'Photo' || x.people.length < 2 || pulled.has(x.id) || !x.people.every((id) => cut.has(id) && same(x, id))) return [x]
    cards.add(key(x.people))
    return x.people.map((id, i) => { couples.add(id); return { ...x, id: i ? `${x.id}-${id}` : x.id, people: [id], face: hosted && cut.get(id).where !== HOSTED ? null : cut.get(id).face } })
  })
  const own = all.filter((x) => !(x.id.startsWith('with-') && cards.has(key(x.people))) && !(couples.has(x.people[0]) && x.id.startsWith('face-')) && !again.has(x.id))
  const main = own.filter((x) => x.id.startsWith('face-')), rest = own.filter((x) => !x.id.startsWith('face-'))
  return [...main, ...finds2, ...rest].filter((x) => x.people.length && x.people.every((id) => byId.has(id)) && !pulled.has(x.id) && !pulled.has(stem(x.from)))
}

/** A round face needs a square picture. In a standing portrait the face is at the top, so that's the part to keep. `by` is a
 * crop picked by eye, for the few this gets wrong: left and top as parts of the picture, and the side as a part of its width. */
async function squareFace(file, by) {
  const upright = await sharp(readFileSync(file)).rotate().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = upright.info
  if (by) { const s = Math.round(by[2] * w); return sharp(upright.data).extract({ left: Math.round(by[0] * w), top: Math.round(by[1] * h), width: s, height: s }).png().toBuffer() }
  if (Math.abs(w - h) < 3) return readFileSync(file)
  const side = Math.min(w, h)
  return sharp(upright.data).extract({ left: Math.round((w - side) / 2), top: h > w * 2.2 ? 0 : Math.round((h - side) * 0.42), width: side, height: side }).png().toBuffer()
}
/** Folders of a build made before. A picture file is named for what it was made from and its width, so the same name is the same
 * picture and doesn't need making again. After changing how they're made, build once with --fresh. */
let before = []
async function writeSizes(file, out, widths) {
  const src = Buffer.isBuffer(file) ? file : readFileSync(file)
  const hash = createHash('sha256').update(src).digest('hex').slice(0, 16)
  const { info: { width, height } } = await sharp(src).rotate().toBuffer({ resolveWithObject: true })
  const sizes = []
  for (const w of widths) {
    const real = Math.min(w, width)
    const name = `img/${hash}-${real}.webp`
    const had = !existsSync(path.join(out, name)) && before.map((d) => path.join(d, name)).find((f) => existsSync(f))
    if (had) cpSync(had, path.join(out, name), { mode: constants.COPYFILE_FICLONE })
    if (!existsSync(path.join(out, name))) await sharp(src).rotate().resize({ width: real }).webp({ quality: w > 1600 ? 84 : 80 }).toFile(path.join(out, name)) // sharp drops camera data unless told to keep it
    sizes.push({ w: real, src: name })
    if (real === width) break
  }
  return { width, height, sizes }
}
/** A Creative Commons picture names its license and links to it. "ND" means no changed versions, so it's only ever shown whole. */
export function licenseOf(rights) {
  const m = /\bCC (BY(?:-(?:NC|ND|SA))*) (\d\.\d)\b/.exec(str(rights))
  return m ? { license: { name: m[0], url: `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/deed.en` }, ...(/ND/.test(m[1]) ? { whole: true } : {}) } : {}
}
/** Norway's archive asks for its website in the credit as well. */
export const credit = (x) => /credit nasjonalarkivet \/ digitalarkivet/i.test(str(x.rights)) && !/digitalarkivet/i.test(str(x.source)) ? `${str(x.source)}, through Digitalarkivet` : str(x.source)

/** The finds list says how wide a small scan may be shown, in words. Take the number out, and what we covered. The rest of the note is about what's still missing, and stays behind. */
export function sizeNote(text) {
  const parts = str(text).split(/(?<=[.!?])\s+/).filter(Boolean)
  const about = parts.filter((s) => /\bpixels?\b|\b(show|keep) it\b|\bon this Mac\b/i.test(s))
  const n = about.map((s) => /([\d,]+)\s*pixels?/i.exec(s)?.[1]).find(Boolean)
  // What we covered or cut away isn't an open question. It goes beside the picture, where somebody looking at a plain box sees why.
  const cut = parts.filter((s) => !about.includes(s) && /^(We (also )?(left|cropped) out|We show two parts|This is two pieces|One column of the card isn['’]t shown|It['’]s covered with)\b/i.test(s))
  return { max: n ? Number(n.replace(/,/g, '')) : null, ...(cut.length ? { cut: cut.join(' ') } : {}) }
}
/** A record's small picture shows the person's own line, not the printed top of the form: one square cut, one twice as wide, and a strip for a phone. */
export async function lineCuts(file, zoom, out) {
  const { data, info: { width: W, height: H } } = await sharp(Buffer.isBuffer(file) ? file : readFileSync(file)).rotate().toBuffer({ resolveWithObject: true })
  const [x, y, w, h] = [zoom[0] * W, zoom[1] * H, zoom[2] * W, zoom[3] * H], between = (v, a, b) => Math.min(b, Math.max(a, v))
  const size = (wide, low, high) => Math.round(Math.min(W, H * wide, between(w * 1.04, low, W * high)))
  // The wide one is as close as the scan allows: the row whole, with one or two on either side.
  const near = Math.min(W * 0.62, Math.max(440, h * 2.6))
  if (size(1, W * 0.16, 0.34) < 200 || size(2, near, 0.62) < 200) return null // too little ink to show at this size
  let row = null
  const cut = async (wide, low, high) => {
    const cw = size(wide, low, high), ch = Math.round(cw / wide)
    const left = Math.round(between(x - w * 0.02, 0, W - cw)), top = Math.round(between(y + h / 2 - ch / 2, 0, H - ch))
    row = [(y - top) / ch, h / ch]
    return (await writeSizes(await sharp(data).extract({ left, top, width: cw, height: ch }).png().toBuffer(), out, wide > 1 ? [560, 1000] : [280, 560])).sizes
  }
  const its = () => (row[0] >= 0 && row[1] <= 0.5 && row[0] + row[1] <= 1.01 ? row.map((n) => Math.round(n * 1000) / 1000) : undefined)
  const square = await cut(1, W * 0.16, 0.34), wide = await cut(2, near, 0.62), r = its(), low = Math.max(W * 0.188, h * 4.5), strip = low <= W * 0.5 ? await cut(3.9, low, Math.max(0.3, low / W)) : null, s = strip && its()
  return { square, wide, ...(r ? { row: r } : {}), ...(strip ? { strip } : {}), ...(s ? { stripRow: s } : {}) }
}
/** Some records are lines from a page already joined, with gaps, so a cut would run across the gaps. Those list their own lines instead: a box each, in the pixels
 *  of a scan `across` wide, and whose line it is. Lines whose
 *  letters reach into each other stay in one box, with where each person's is in it, 0 to 1. They're drawn as one print, each the full width, with white between. */
export async function joinLines(file, { across, lines }, out) {
  const { data, info: { width: W } } = await sharp(Buffer.isBuffer(file) ? file : readFileSync(file)).rotate().toBuffer({ resolveWithObject: true }), k = W / across, wide = 1000, gap = 12
  let top = 0; const parts = [], rows = {}
  for (const { box, who } of lines) {
    const [left, y, width, height] = box.map((n) => Math.round(n * k)), high = Math.round((wide * height) / width)
    parts.push({ input: await sharp(data).extract({ left, top: y, width, height }).resize(wide, high, { fit: 'fill' }).toColourspace('srgb').png().toBuffer(), left: 0, top }); for (const [id, [from, tall]] of Object.entries(typeof who === 'string' ? { [who]: [0, 1] } : who ?? {})) rows[id] = [top + from * high, tall * high]; top += high + gap
  }
  const H = top - gap, part = (n) => Math.round((n / H) * 1000) / 1000
  const joined = await sharp({ create: { width: wide, height: H, channels: 3, background: '#fff' } }).composite(parts).png().toBuffer()
  return { wide: (await writeSizes(joined, out, [560, 1000])).sizes, shape: Math.round((wide / H) * 1000) / 1000, rows: Object.fromEntries(Object.entries(rows).map(([id, r]) => [id, r.map(part)])) }
}
/** Pictures that are kept off Artifacts, by id, and lost their mark on the way: `wall` for one that only one story uses, `artifacts` for one that's still on somebody's page. */
export const lostMark = (site, finds) => ['wall', 'artifacts'].flatMap((mark) => { const only = new Set((finds?.items ?? []).filter((x) => x[mark] === false).map((x) => x.id)); return [...new Set([...site.people, ...site.relatives].flatMap((p) => p.pictures).filter((x) => only.has(x.id) && x[mark] !== false).map((x) => x.id))] })

/** A picture with a rule about how it's shown (site-content/picture-rules.json) gets the one mark every view keeps to: `whole`, never trimmed or cut to a
 * shape. It's nobody's round face, and it has no part worth going to, so no smaller file of a part of it is ever made. `portraits` are the ones that are
 * somebody's own cut-out already, which can still be their face. */
export const keepWhole = (pictures, rules, portraits = []) => { const at = (x, ids) => ids.some((id) => x.id === id || x.id === `${id}-${x.people[0]}`); return pictures.map((x) => (at(x, rules) ? { ...x, whole: true, zoom: null, face: at(x, portraits) && x.face === x.from ? x.face : null } : x)) }

async function writePicture(x, out, crops, joined) {
  const { from, face, where, trim, missing, ...rest } = x
  // A picture cut from a page can come with a blank strip of the paper beside it.
  const file = trim ? await sharp(readFileSync(from)).rotate().trim({ threshold: 24 }).png().toBuffer() : from
  return { ...rest, ...sizeNote(missing), ...(await writeSizes(file, out, WIDTHS)), ...(x.kind !== 'Record' || x.calm ? {} : joined[x.id] ? { line: await joinLines(file, joined[x.id], out) } : x.zoom ? { line: await lineCuts(file, x.zoom, out) } : {}), face: face ? (await writeSizes(await squareFace(face, x.id.startsWith('face-') ? crops[x.people[0]] : null), out, [120, 270, 400, 800])).sizes : null }
}

const stamp = (dir) => { const h = createHash('sha256'); const walk = (d) => { for (const n of readdirSync(d).sort()) { const f = path.join(d, n); const s = statSync(f); if (s.isDirectory()) walk(f); else h.update(`${path.relative(dir, f)}:${s.size}:${Math.round(s.mtimeMs)}`) } }; walk(dir); return h.digest('hex').slice(0, 10) }

/** The same data with nothing in it that names one of these: a field that is one goes, and so does a thing in a list whose own id is one. */
export function withoutIds(x, ids) {
  const is = (v) => typeof v === 'string' && (ids.has(v) || ids.has(v.replace(/-(p\d+|you|living-\d+)$/, '')))
  if (Array.isArray(x)) return x.filter((v) => !is(v) && !is(v?.id)).map((v) => withoutIds(v, ids))
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).filter(([k, v]) => !is(k) && !is(v)).map(([k, v]) => [k, withoutIds(v, ids)]))
  return x
}
/** The views that are switched on, from their own ready.ts, and those of them that ask for a folder of files (`base`). */
export function switchedOn(at = path.join(REPO, 'app/src/views')) {
  const on = readdirSync(at, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(path.join(at, d.name, 'ready.ts')) && /^export default true\b/m.test(readFileSync(path.join(at, d.name, 'ready.ts'), 'utf8'))).map((d) => d.name).sort()
  return { on, needs: on.filter((n) => /\bbase\b/.test(readFileSync(path.join(at, n, 'index.tsx'), 'utf8'))) }
}

/** Where a landing's town is, from the family file: this person's own place first, then anyone's. */
const spotOf = (name, id, everyone) => {
  const near = [everyone.find((p) => p.id === id), ...everyone].flatMap((p) => p?.places ?? []).find((s) => s.lat != null && str(s.name).startsWith(`${name},`) && ['town', 'near'].includes(s.close))
  return near ? { lat: near.lat, lon: near.lon, name, close: 'town' } : null
}

/** The one picture each person's round face comes from: the first of theirs that has one, which is how every view picks it. */
export const firstFaces = (pictures, ids) => new Map(ids.flatMap((id) => { const x = pictures.find((y) => y.face && y.people.includes(id)); return x ? [[id, x]] : [] }))
/** The real family's own choices about pictures, for every tool that has to choose the same ones as the site. */
export function choices(data) {
  const at = (f) => path.join(data, f), maybe = (f, d) => (existsSync(at(f)) ? read(at(f)) : d), off = maybe('site-content/keep-off.json', {}), rules = read(at('site-content/picture-rules.json'))
  return { finds: maybe('finds/finds.json', null), dirs: { photos: at('family'), finds: at('finds') }, off: [...(off.pulled ?? []), ...(off.waiting ?? [])], uncut: ruled(rules), portraits: cutOuts(rules), crops: maybe('site-content/faces.json', {}) }
}
/** Every picture a build has, in the order a page has them, with the rules kept. A hosted one has only those that may go up. */
export async function picturesOf(everyone, { finds, dirs, off = [], uncut = [], portraits = [] }, hosted) {
  const all = keepWhole(await listPictures(everyone, finds, dirs, off, hosted), uncut, portraits)
  return { all, pictures: hosted ? all.filter((x) => x.where === HOSTED) : all }
}

/** `mapOnly` is the small copy the stills are taken from: everybody, and the one picture each round face on the hosted site comes from. */
export async function pack({ mapOnly = false, desktopSuggestions, family, finds = null, title, dirs, parts, dist, out, hosted = false, known = {}, couples = {}, off = [], crops = {}, joined = {}, pitches = {}, birthNameOnly = [], chapters = [], never = [], on = null, needs = [], whole = false, trying = false, saidYes = [], story = null, looks = {}, film = null, filmDir = null, uncut = [], portraits = [], taken = null, credits = [] }) {
  if (family.format !== 1) throw new Error("The family file isn't format 1")
  const strange = unknownFields(family)
  if (strange.length) throw new Error(`Stopped, nothing was replaced. The family file has fields the site doesn't show, so their words would be lost. Show each one, or say in tools/site/fields.mjs why it stays off:\n- ${strange.join('\n- ')}`)
  const everyone = [...family.people, ...(family.relatives ?? [])], living = livingIn(family)
  const notes = unsureWrong({ family, finds, chapters, story }, living)
  if (notes.length) throw new Error(`Stopped, nothing was replaced:\n- ${notes.join('\n- ')}`)
  const ids = new Set(everyone.map((p) => p.id))
  if (ids.size !== everyone.length || !ids.has('you')) throw new Error('The family file has a missing or repeated id')
  const people = family.people.map(cleanPerson)
  const relatives = (family.relatives ?? []).map(cleanPerson)

  for (const p of [...people, ...relatives]) if (birthNameOnly.includes(p.id)) p.birthNameOnly = true

  const { all, pictures: may } = await picturesOf(everyone, { finds, dirs, off, uncut, portraits }, hosted || mapOnly)
  const pictures = mapOnly ? [...new Set(firstFaces(may, [...ids]).values())] : may
  const left = all.filter((x) => !pictures.includes(x))
  // A record that stays home can still be how we know two people were married. The hosted copy gets that they were, and nothing about where it says so.
  const byId = new Map([...people, ...relatives].map((p) => [p.id, p]))
  for (const x of left) if (x.reads) for (const a of x.people.flatMap((id) => byId.get(id) ?? [])) for (const b of a.spouses.flatMap((id) => byId.get(id) ?? [])) if (a.name.known && b.name.known && recordWeds(x.reads, a.name, b.name)) { a.wed = [...new Set([...(a.wed ?? []), b.id])]; b.wed = [...new Set([...(b.wed ?? []), a.id])] }
  const marked = (dir) => !!dir && existsSync(path.join(dir, 'hosted-ok'))

  const tmp = `${out}.next`
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(path.join(tmp, 'img'), { recursive: true })
  mkdirSync(path.join(tmp, 'data'))
  cpSync(dist, tmp, { recursive: true })

  const ready = []
  for (const x of pictures) {
    if (!existsSync(x.from) || (x.face && !existsSync(x.face))) { console.warn(`Skipped a picture that isn't there: ${x.id}`); continue }
    ready.push(await writePicture(x, tmp, crops, joined))
  }
  for (const p of [...people, ...relatives]) p.pictures = ready.filter((x) => x.people.includes(p.id))

  // A section is several records that belong together, in one place in one person's life. It isn't in the pictures, so nothing
  // can use it as a cover, a face or something to search for.
  const sections = (mapOnly ? [] : finds?.sections ?? []).filter((x) => x.people?.length && x.people.every((id) => ids.has(id)) && !off.includes(x.id))
  const heldBack = hosted ? sections.filter((x) => !goesUp(x)) : []
  // Each page in a section has its own mark. One that stays on this Mac is left out and the words around it stay. One with no mark
  // stops the build, since nobody has said yet whether it may go up.
  const scansOf = (x) => [...(x.named ?? []), ...(x.census?.pages ?? [])].filter((y) => y.file)
  const goes = (y) => !hosted || goesUp(y)
  if (hosted) {
    const open = [...(finds?.items ?? []).filter((x) => ready.some((r) => r.id === x.id)), ...sections.filter((s) => !heldBack.includes(s)).flatMap((x) => scansOf(x).filter(goes).map((y) => ({ id: y.id, rights: y.rights ?? x.census?.rights })))].filter((x) => unsettled(x.rights))
    if (open.length) throw new Error(`Stopped, nothing was replaced. These are marked to go up, and their rights aren't settled:\n- ${open.map((x) => `${x.id}: ${str(x.rights) || 'no note'}`).join('\n- ')}`)
    const none = sections.filter((s) => !heldBack.includes(s)).flatMap(scansOf).filter((y) => y.where !== HOSTED && y.where !== MAC)
    if (none.length) throw new Error(`Stopped, nothing was replaced. These pages don't say whether they may go up: ${none.map((y) => y.id).join(', ')}`)
  }
  const inSections = [] // the pages inside them. Only the Summary may show one of these, with its own words
  for (const x of sections.filter((s) => !heldBack.includes(s))) {
    const scan = async (y, more) => ({ id: y.id, kind: 'Record', people: x.people, why: '', year: null, about: false, face: null, reads: '', calm: true, zoom: y.zoom ?? null, source: str(y.source ?? more.source), url: y.url ?? more.url ?? null, title: str(y.name ?? more.title), caption: str(y.says ?? more.caption), ...(await writeSizes(findFile(dirs, y.file, y.id), tmp, WIDTHS)) })
    const c = x.census
    const clean = {
      id: x.id, year: x.year, title: str(x.title), text: str(x.text), why: str(x.why), ...note(x),
      named: await Promise.all((x.named ?? []).map(async (n) => ({ name: str(n.name), year: n.year, age: str(n.age), text: str(n.text), scan: n.file && goes(n) ? await scan(n, {}) : null }))),
      census: c ? { year: c.year, text: str(c.text), why: str(c.why), ...note(c), pages: await Promise.all(censusTitles((c.pages ?? []).filter(goes), c.year).map(([g, title]) => scan(g, { source: c.source, url: c.url, title, caption: str(c.text || x.text) }))) } : null,
    }
    for (const p of [...people, ...relatives]) if (x.people.includes(p.id)) (p.sections ??= []).push(clean)
    const files = new Map([...(x.named ?? []), ...(x.census?.pages ?? [])].filter((y) => y.file).map((y) => [y.id, y.file]))
    for (const y of [...clean.named.map((n) => n.scan), ...(clean.census?.pages ?? [])]) if (y) inSections.push({ pic: y, from: findFile(dirs, files.get(y.id), y.id) })
  }

  const has = { flight: null, landing: null }, unsure = []
  let landings = {}, towns = {}
  for (const name of ['flight', 'landing']) {
    const from = parts?.[name]
    if (!from || !existsSync(path.join(from, `${name}.js`))) continue
    if (hosted && !existsSync(path.join(from, 'hosted-ok'))) { console.warn(`Left out the ${name}: its maps and pages aren't marked for hosting yet`); continue }
    // The folder's name changes with what's in it, so a browser can keep every file and never ask again. Asking again on every
    // landing is what made a phone's memory climb.
    if (name === 'landing') {
      const made = packLanding({ from, out: tmp, ids, stamp })
      towns = made.towns; unsure.push(...made.wrong, ...unsureWrong({ landing: towns }, living))
      if (made.folder) has.landing = `${made.folder}/landing.js`
      if (!made.wrong.length) landings = Object.fromEntries(Object.entries(towns).map(([id, v]) => [id, { level: str(v.level) || 'place', place: str(v.place), pitch: pitches[v.place]?.pitch ?? 48, at: spotOf(str(v.place), id, everyone) }]))
      continue
    }
    const made = packFlight({ from, out: tmp, stamp }); unsure.push(...made.wrong)
    if (made.folder) has.flight = `${made.folder}/flight.js`
  }

  // Files made for one view alone: parts/views/<view> in the data folder. Its folder's name changes with what's in it, like the others.
  // folders.mjs has the list of what each may hold. A view that isn't switched on keeps them home (`on`), and in a hosted build they never name a record that stays on this Mac.
  const views = {}, own = parts?.views
  const stays = hosted ? new Set([...(finds?.items ?? []).filter((x) => !goesUp(x)), ...heldBack, ...sections.flatMap((x) => scansOf(x).filter((y) => heldBack.includes(x) || !goes(y)))].map((x) => x.id)) : null
  for (const id of own && existsSync(own) ? readdirSync(own).filter((n) => /^[a-z]+$/.test(n)) : []) {
    const from = path.join(own, id)
    if (on && !on.includes(id)) { console.warn(`Left out the files for ${id}: it isn't switched on`); continue }
    if (hosted && !marked(from)) { console.warn(`Left out the files for ${id}: they aren't marked for hosting yet`); continue }
    if (id === 'summary' && (story || film)) continue // it's made fresh below, which says so when there's both
    const made = packView({ id, from, out: tmp, stamp, keep: (x) => (stays ? withoutIds(x, stays) : x) })
    unsure.push(...made.wrong); for (const [n, x] of Object.entries(made.was)) unsure.push(...unsureWrong({ [path.basename(n, '.json')]: x }, living))
    if (made.folder) views[id] = `${made.folder}/`
  }

  // The mark in the folder of record prints goes along with them, further down.
  const mark = hosted && marked(parts?.records) && notItself('hosted-ok', readFileSync(path.join(parts.records, 'hosted-ok'))); if (mark) unsure.push(`The records have hosted-ok, and ${mark}`)
  if (unsure.length) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`Stopped, nothing was replaced:\n- ${unsure.join('\n- ')}`) }

  // The parts of scans those views show, cut from the pictures already in this copy
  const sources = sourcesOf({ ready, pictures, inSections, uncut }); Object.assign(views, await cutParts({ out: tmp, views, sources }))

  // The Story, made fresh for this copy, so a picture that isn't in this copy stops it. When there's a film it's that, and otherwise the steps that came before it.
  if ((story || film) && (!on || on.includes('summary'))) {
    if (views.summary || (own && existsSync(path.join(own, 'summary')))) throw new Error('The Summary has a story and a folder of its own files. Keep one')
    const from = new Map([...inSections.map((x) => [x.pic.id, x.from]), ...pictures.map((x) => [x.id, x.from])])
    const same = { ready: [...inSections.map((x) => x.pic), ...ready], from: (id) => from.get(id), write: (file, widths) => writeSizes(file, tmp, widths), people: [...people, ...relatives], hosted, out: tmp }
    views.summary = film ? await packFilm({ film, folder: filmDir, ...same }) : await packSteps({ story, looks, ...same })
  }

  // Small prints of records, for people with no photo. A hosted build needs their folder marked, and leaves out any print made from a picture that isn't going up.
  let records = {}
  const prints = parts?.records
  if ((!hosted || marked(prints)) && prints && existsSync(path.join(prints, 'index.json'))) {
    const folder = `parts/records-${stamp(prints)}`
    records = Object.fromEntries(Object.entries(read(path.join(prints, 'index.json'))).filter(([id, r]) => ids.has(id) && !off.includes(r.find) && (!hosted || ready.some((x) => x.id === r.find)) && existsSync(path.join(prints, path.basename(r.file)))).map(([id, r]) => [id, { src: `${folder}/${path.basename(r.file)}`, w: r.w, h: r.h, title: str(ready.find((x) => x.id === r.find && x.people.includes(id))?.title || r.title), year: r.year ?? null }]))
    mkdirSync(path.join(tmp, folder), { recursive: true })
    for (const r of Object.values(records)) cpSync(path.join(prints, path.basename(r.src)), path.join(tmp, r.src))
    if (hosted) cpSync(path.join(prints, 'hosted-ok'), path.join(tmp, folder, 'hosted-ok'))
  }

  // The stills of the Overview, which the page shows until the map is here (npm run stills takes them). They have the closest family's
  // faces and names in them, so they only go up when they were taken with the same ones this build has, and when the family file, the
  // map and the faces are still what they were then. A trial only leaves old ones out.
  const shownHere = [...people, ...relatives], stills = [], copies = [], stale = new Set(), from = parts?.still, stamped = from && path.join(from, 'stamp.json')
  const since = taken && from && existsSync(path.join(from, 'stills.json')) ? changed(existsSync(stamped) ? read(stamped) : null, taken) : []
  if ((!hosted || marked(from)) && from && existsSync(path.join(from, 'stills.json'))) for (const { file, faces = {}, names = {}, ...x } of read(path.join(from, 'stills.json'))) {
    for (const [id, was] of Object.entries(faces)) { const now = shownHere.find((p) => p.id === id)?.pictures.find((y) => y.face)?.face.map((y) => path.basename(y.src)); if (!now?.includes(was)) stale.add(id) }
    for (const [id, was] of Object.entries(names)) if (shownHere.find((p) => p.id === id)?.name.short !== was) stale.add(id)
    const at = path.join(from, path.basename(file)), src = `img/${createHash('sha256').update(readFileSync(at)).digest('hex').slice(0, 16)}-0.webp`
    stills.push({ src, ...x }); copies.push([at, src])
  }
  if (trying && (stale.size || since.length)) { console.warn('Left out the stills of the Overview: they’re from before a change'); stills.length = copies.length = since.length = 0; stale.clear() }
  for (const [at, src] of copies) cpSync(at, path.join(tmp, src))

  const site = { format: 1, title, madeUp: family.madeUp === true, hosted, made: family.made, people, relatives, landings, records, chapters: packChapters(chapters, { ids, pictures: new Set(ready.map((x) => x.id)) }), ...(credits.length ? { credits } : {}), parts: has, views }
  // The whole file is for our own checks. A visit loads it in two parts, each named for what's in it.
  writeFileSync(path.join(tmp, 'data/site.json'), JSON.stringify({ ...site, stills: stills.map((x) => x.src) }))
  const named = (kind, x) => { const s = JSON.stringify(x), at = `data/${kind}-${createHash('sha256').update(s).digest('hex').slice(0, 10)}.json`; writeFileSync(path.join(tmp, at), s); return at }
  const { first, rest } = split(site, desktopSuggestions)
  const flightDir = has.flight && path.posix.dirname(has.flight), list = flightDir && path.join(tmp, flightDir, 'first.json')
  const page = path.join(tmp, 'index.html')
  writeFileSync(page, listFirst(nameFirst(hosted ? behindDoor(readFileSync(page, 'utf8')) : readFileSync(page, 'utf8'), title), { family: named('first', { ...first, rest: named('rest', rest) }), stills, flight: flightDir, sets: list && existsSync(list) ? read(list) : null }))

  const heldPrints = hosted && prints && existsSync(path.join(prints, 'index.json')) ? Object.values(read(path.join(prints, 'index.json'))).filter((r) => !ready.some((x) => x.id === r.find)).map((r) => path.join(prints, path.basename(r.file))).filter((f) => existsSync(f)) : []
  // A face can be cut square before it's written, which gives it another name, so those are looked for as well.
  const macOnly = hosted ? heldFiles(everyone, finds, dirs) : [], cutFaces = hosted ? await Promise.all(everyone.filter((p) => !goesUp(p.photo) && p.photo?.file && existsSync(path.join(dirs.photos, p.photo.file))).map((p) => squareFace(path.join(dirs.photos, p.photo.file), crops[p.id]))) : []
  const wrong = verify(tmp, { everyone, heldPrints, never: never.filter((f) => existsSync(f)), macOnly: [...macOnly, ...cutFaces], known })
  if (!mapOnly) wrong.push(...lostCouples(family, site, couples)) // nobody reads the stills' small copy
  wrong.push(...(await checkCuts({ out: tmp, views, sources, held: macOnly })))
  if (!list || existsSync(list)) { const heavy = tooHeavy(tmp); if (trying) heavy.forEach((x) => console.warn(x)); else wrong.push(...heavy) } else console.warn('The flight has no first.json, so its files wait for its code and nothing weighs the first visit')
  wrong.push(...notesIn(site, 'site.json', saidYes), ...notesIn(towns, 'landing', saidYes))
  for (const [id, at] of Object.entries(views)) for (const f of readdirSync(path.join(tmp, at)).filter((n) => n.endsWith('.json'))) wrong.push(...notesIn(read(path.join(tmp, at, f)), `${id}/${f}`, saidYes))
  for (const id of lostMark(site, finds)) wrong.push(`A picture that's kept off Artifacts lost its mark: ${id}`)
  if (whole && family.madeUp) wrong.push('This is the made-up family, and a real build never says so or shows it')
  if (whole && !stills.length) wrong.push(`The stills of the Overview are missing, or aren't marked for hosting: npm run stills takes them`)
  if (whole && stills.length && without(stills).length) wrong.push(`The stills of the Overview have none for ${without(stills).join(', ')}, or an old one: take them again with npm run stills`)
  if (since.length) wrong.push(`The stills of the Overview are from before a change in ${since.join(' and ')}: take them again with npm run stills`)
  if (stale.size) wrong.push(`The stills of the Overview show an older picture or name of ${[...stale].join(', ')}: take them again with npm run stills`)
  for (const id of needs) if (!views[id]) wrong.push(`${id} is switched on and its files are missing${own && existsSync(path.join(own, id)) ? ": they aren't marked for hosting" : ''}`)
  if (wrong.length) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`Stopped, nothing was replaced:\n- ${wrong.join('\n- ')}`) }

  // The data, code and styles, squeezed once here so the Mac's server never does it while somebody waits. The hosted server squeezes its own.
  if (!hosted) for (const n of readdirSync(tmp, { recursive: true }).map(String)) {
    if (!/\.(json|js|css|html|svg)$/.test(n) || statSync(path.join(tmp, n)).size < 1400) continue
    writeFileSync(path.join(tmp, `${n}.gz`), gzipSync(readFileSync(path.join(tmp, n)), { level: 9 }))
  }

  const old = `${out}.old`
  rmSync(old, { recursive: true, force: true })
  if (existsSync(out)) renameSync(out, old)
  renameSync(tmp, out)
  rmSync(old, { recursive: true, force: true })
  return { people: people.length, relatives: relatives.length, living: people.filter((p) => p.living).length, pictures: ready.length, leftOut: left.length, landings: Object.keys(landings).length, chapters: site.chapters.length, parts: has }
}

if (import.meta.main) {
  const real = process.argv.includes('--family')
  const hosted = process.argv.includes('--hosted')
  const trial = process.argv.includes('--trial') ? path.resolve(process.argv[process.argv.indexOf('--trial') + 1]) : null
  const next = process.argv.includes('--next') // a candidate beside the working site, which it never touches
  const dist = path.join(REPO, 'dist')
  if (!real) {
    // `--film` makes a second sample beside the first, where the Story is a film.
    const S = path.join(REPO, 'samples'), asFilm = process.argv.includes('--film')
    const out = path.join(REPO, asFilm ? 'build/sample-film' : 'build/sample')
    mkdirSync(path.dirname(out), { recursive: true })
    console.log(await pack({ family: read(path.join(S, 'family.json')), finds: read(path.join(S, 'finds.json')), story: read(path.join(S, 'steps.json')), looks: read(path.join(S, 'steps-looks.json')), ...(asFilm ? { film: (await import('../../samples/film.mjs')).default, filmDir: path.join(S, 'film') } : {}), chapters: readChapters(path.join(S, 'chapters')), credits: readCredits(path.join(S, 'credits.md')), title: 'The Merrows', dirs: { photos: path.join(S, 'pictures'), finds: S }, parts: { flight: process.env.DEWEY_FLIGHT, landing: null, views: path.join(S, 'views') }, dist, out, hosted }))
  } else {
    const out = path.join(DATA, 'site', hosted ? 'hosted' : trial ? 'trial' : next ? 'next' : 'mac')
    if (out.startsWith(REPO)) throw new Error('The real family never goes in this repo')
    // `--next --trial <folder>` tries a flight that isn't in parts yet, in site/trial, and only warns when it's heavy.
    const maybe = (f, d) => (existsSync(f) ? read(f) : d)
    const content = maybe(path.join(DATA, 'site-content/site.json'), { title: 'The Deweys' })
    const keepOff = maybe(path.join(DATA, 'site-content/keep-off.json'), {})
    const seen = path.join(DATA, 'site', 'names-shown-before.json')
    const known = maybe(seen, {})
    // A record can use a name that also belonged to somebody who's been taken out. Each one looked at and let through has a reason beside it.
    const looked = Object.keys(maybe(path.join(DATA, 'site-content/names-looked-at.json'), {}))
    const watch = Object.fromEntries(Object.entries(known).filter(([id]) => !looked.includes(id)))
    // Everybody who was husband and wife in the last build, so a reworded line can't take that away unseen (couples.mjs).
    const wed = path.join(DATA, 'site', 'couples-shown-before.json')
    if (!existsSync(wed)) console.warn("There's no list of the couples an earlier build showed, so this build starts it")
    const couples = { before: maybe(wed, []), looked: maybe(path.join(DATA, 'site-content/couples-looked-at.json'), {}) }
    const family = read(path.join(DATA, 'family/family.json'))
    // Pictures with something on them that's covered or cut away on the site: the originals never go in any build.
    const whole = maybe(path.join(DATA, 'finds/whole-pages.json'), { items: [] }).items.filter((x) => x.status !== 'ready' && !x.alreadyWhole).flatMap((x) => x.pages.map((p) => p.file))
    const never = [...(keepOff.never ?? []), ...whole].map((f) => path.join(DATA, f))
    mkdirSync(path.dirname(out), { recursive: true, mode: 0o700 })
    if (!process.argv.includes('--fresh')) before = ['next', 'mac', 'hosted'].map((n) => path.join(DATA, 'site', n))
    console.log(await pack({ family, desktopSuggestions: maybe(path.join(DATA, 'site-content/desktop-suggestions.json'), undefined), couples, saidYes: maybe(path.join(DATA, 'site-content/words-allowed.json'), []), trying: !!trial, whole: !trial, ...((hosted || next) && !trial && !process.argv.includes('--every-view') ? switchedOn() : {}), ...choices(DATA), story: maybe(process.argv.find((x) => x.startsWith('--story='))?.slice(8) ?? path.join(DATA, 'stories/finished/steps.json'), null), looks: maybe(path.join(DATA, 'stories/finished/steps-looks.json'), {}), film: maybe(path.join(DATA, 'stories/finished/film/film.json'), null), filmDir: path.join(DATA, 'stories/finished/film'), title: content.title, credits: readCredits(path.join(DATA, 'site-content/credits.md')), chapters: readChapters(path.join(DATA, 'stories/finished')), birthNameOnly: content.birthNameOnly, parts: { flight: content.flight === false && !next ? null : trial ?? path.join(DATA, 'parts/flight'), landing: path.join(DATA, 'parts/landing'), records: path.join(DATA, 'parts/records'), views: path.join(DATA, 'parts/views'), still: path.join(DATA, STILLS) }, taken: await stampNow(DATA, listPictures), dist, out, hosted, known: watch, never, pitches: maybe(path.join(DATA, 'site-content/landings.json'), {}), joined: maybe(path.join(DATA, 'site-content/joined-lines.json'), {}) }))
    for (const p of [...family.people, ...(family.relatives ?? [])]) if (p.id !== 'you' && p.name?.full && p.name.known !== false) known[p.id] = [...new Set([fingerprint(p.name.full), fingerprint(p.name.short || p.name.full)])]
    writeFileSync(seen, JSON.stringify(known), { mode: 0o600 })
    if (!trial) writeFileSync(wed, JSON.stringify(marriedOn(read(path.join(out, 'data/site.json')))), { mode: 0o600 })
    if (!hosted && !next) { const { makeApp } = await import('./mac-app.mjs'); console.log(await makeApp(path.join(DATA, 'Dewey Ancestry.app'), out)) }
  }
}
