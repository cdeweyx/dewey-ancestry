// The family's story for the Summary view: words, and pictures cut to the one part worth looking at.
// It's made fresh for each copy of the site. The hosted copy gets only what each screen says may go online, so a private
// picture, its id and its words are never in it. A screen that doesn't say stops the hosted copy.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const LABELS = ['On record', 'Probably', 'Family story', "We don't know"]
const WIDE = [720, 1440, 2200], PHONE = [480, 860, 1290]
export const MOST_WORDS = 40
const GAP = .015 // the white between two rows of a line set in rows, as a share of its width
const str = (v) => (typeof v === 'string' ? v.trim() : '')
/** Words as they read, without the marks around a linked name. */
export const plain = (t) => str(t).replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
const count = (t) => plain(t).split(/\s+/).filter(Boolean).length

/** What one screen shows in this copy. In the hosted copy, whatever the private version had is gone from here on. */
export function screenFor(s, hosted, where) {
  if (!hosted) return s
  if (!('hosted' in s) || s.hosted === undefined) throw new Error(`${where} doesn't say what goes online`)
  const h = s.hosted
  if (h === null) return s
  if (typeof h !== 'object' || !('file' in h || 'find' in h)) throw new Error(`${where} has something in "hosted" we can't read`)
  // Only what's safe by itself comes across. What the ink says, the caption and the kind all belong to the picture that stayed home.
  return { hosted: h, find: h.find ?? null, kind: h.kind ?? '', words: h.words ?? s.words, ink_words: h.ink_words ?? null, caption: h.caption ?? '', label: h.label ?? s.label, source: h.source ?? '', people: h.people ?? s.people, why: s.why }
}

const L = '\\p{L}\\p{M}'
const safe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Links the people a screen lists, the first time its words name them. A first name two of them share is left alone. */
export function linkNames(words, ids, people, tell = () => {}) {
  let out = str(words)
  const who = [...new Set(ids ?? [])].map((id) => people.get(id)).filter((p) => p && (p.id === 'you' ? p.ownName : p.name.known))
  const first = (p) => (p.id === 'you' ? p.ownName.split(' ')[0] : p.name.first.split(' ')[0])
  for (const p of who) {
    if (out.includes(`](${p.id})`)) continue
    const shared = who.some((q) => q !== p && first(q) === first(p))
    const names = [...new Set([p.id !== 'you' || p.name.full.startsWith(`${first(p)} `) ? p.name.full : '', p.id === 'you' ? p.ownName : p.name.short, shared ? '' : first(p)])].filter((n) => n.length > 1)
    const parts = out.split(/(\[[^\]]+\]\([^)\s]+\))/)
    const hit = names.some((n) => parts.some((t, i) => {
      if (t.startsWith('[')) return false
      // A first name takes a last name with it, since a married name isn't always the one in the file.
      const m = new RegExp(`(?<![${L}])${safe(n)}(?:(?<=${safe(first(p))}) \\p{Lu}[${L}]+)?(?![${L}])`, 'u').exec(t)
      if (!m) return false
      parts[i] = `${t.slice(0, m.index)}[${m[0]}](${p.id})${t.slice(m.index + m[0].length)}`
      return true
    }))
    if (hit) out = parts.join('')
    else if (shared) tell(p.id)
  }
  return out
}

/** Whether a title has anything in it that the words don't. */
export function saysMore(title, words) {
  const list = (t) => plain(t).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [], has = new Set(list(words))
  return list(title).some((w) => !has.has(w) && !['a', 'an', 'the', 'in', 'at', 'on', 'of', 'and', 'by', 'to', 'probably', 'about', 's'].includes(w))
}

const inside = (r) => Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === 'number') && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001
/** The part to show on a phone when nobody has picked one: a long strip gets taller around the same line. A picture that's a strip itself has no more height to give, so it's cut to its start. */
export function phonePart([x, y, w, h], W, H) {
  if ((w * W) / (h * H) <= 2.2) return [x, y, w, h]
  const tall = Math.min(1, (w * W) / 2 / H), top = Math.min(1 - tall, Math.max(0, y + h / 2 - tall / 2))
  return [x, top, Math.min(w, (tall * H * (tall < 1 ? 2.2 : 6)) / W), tall]
}

/** Where the row that's about somebody lands in a cut, as shares of it. Nothing when the row isn't all in it, or when it's all there is. */
export function markIn([x, y, w, h], part) {
  if (Array.isArray(part[0])) return null
  const [X, Y, W, H] = part, m = [(x - X) / W, (y - Y) / H, w / W, h / H], left = Math.max(0, m[0]), right = Math.min(1, m[0] + m[2])
  if (m[1] < -.02 || m[1] + m[3] > 1.02 || right - left < .3 || m[3] > .85) return null
  return [left, Math.max(0, m[1]), right - left, Math.min(1 - Math.max(0, m[1]), m[3])].map((n) => Math.round(n * 1e4) / 1e4)
}

/** One row that's marked, or a list of them. */
const bands = (m) => (!m ? [] : Array.isArray(m[0]) ? m : [m])

async function cut(img, part, widths, write) {
  if (Array.isArray(part[0])) return stack(img, part, widths, write)
  const [x, y, w, h] = part
  const W = img.info.width, H = img.info.height
  const left = Math.round(x * W), top = Math.round(y * H), width = Math.max(1, Math.min(W - left, Math.round(w * W))), height = Math.max(1, Math.min(H - top, Math.round(h * H)))
  const c = await write(await sharp(img.data).extract({ left, top, width, height }).png().toBuffer(), widths)
  return { w: c.width, h: c.height, sizes: c.sizes }
}
/** A line too long for the page, cut between its words and set in rows. White shows between the pieces, so it never looks like one piece of the page. */
async function stack(img, rows, widths, write) {
  const W = img.info.width, H = img.info.height, width = Math.round(Math.max(...rows.map((r) => r[2])) * W), gap = Math.max(2, Math.round(width * GAP))
  let top = 0
  const pieces = []
  for (const [x, y, w, h] of rows) {
    const left = Math.round(x * W), up = Math.round(y * H), box = { left, top: up, width: Math.min(W - left, Math.round(w * W), width), height: Math.min(H - up, Math.round(h * H)) }
    pieces.push({ input: await sharp(img.data).extract(box).png().toBuffer(), left: 0, top }); top += box.height + gap
  }
  const c = await write(await sharp({ create: { width, height: top - gap, channels: 3, background: '#fff' } }).composite(pieces).png().toBuffer(), widths)
  return { w: c.width, h: c.height, sizes: c.sizes }
}

/** A picture's own average color. It holds the picture's place until it's here. */
const ownColor = async (img) => [...(await sharp(img.data).flatten({ background: '#fff' }).resize(1, 1, { fit: 'fill' }).removeAlpha().raw().toBuffer())].slice(0, 3)

/**
 * `ready` is the pictures already in this copy of the site, so in the hosted copy nothing held back is in it. `from` says which file
 * each came from, and `write` puts a cut in the site's own picture folder, where the last check looks at every file.
 */
export async function packStory({ story, looks = {}, ready, from, write, people, hosted = false, out, warn = console.warn }) {
  const byId = new Map(people.map((p) => [p.id, p])), pics = new Map(ready.map((x) => [x.id, x])), made = new Map()
  const words = (t, where) => {
    const v = str(t)
    if (/[\u2014\u2015]/.test(v)) throw new Error(`${where} has an em dash`)
    if (/politis/i.test(v)) throw new Error(`${where} has a name we don't use`)
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(v)) throw new Error(`${where} has something like a Social Security number`)
    for (const [, id] of v.matchAll(/\]\(([^)\s]+)\)/g)) if (!byId.has(id)) throw new Error(`${where} links to somebody who isn't in the family file (${id})`)
    return v
  }
  // `key` finds the crop: the picture's id, then "id#2" for the second screen that shows a different part of the same page.
  const picture = async (id, where, kind, key = id) => {
    const x = pics.get(id)
    if (!x) throw new Error(hosted ? `${where} names a picture that isn't going online (it isn't in this copy)` : `${where} names a picture that isn't in the finds list (${id})`)
    if (made.has(key)) return made.get(key)
    const file = readFileSync(from(id)), img = await sharp(file).rotate().toBuffer({ resolveWithObject: true }), W = img.info.width, H = img.info.height
    // A crop is picked by eye on one file. When that file has been replaced, the crop could be on the wrong line, so it isn't used.
    const mark = createHash('sha256').update(file).digest('hex').slice(0, 12), said = looks[key] ?? {}, old = !!said.of && said.of !== mark
    if (old) warn(`The picture for ${key} has changed since its crop was picked. Look again (it's ${mark} now)`)
    const at = old ? {} : said
    // Our picture can be one line cut from a page. When the page itself is in this copy too, a computer shows more of it around that line.
    const page = at.page && pics.get(at.page.id), around = page && !page.whole && !x.whole ? await sharp(readFileSync(from(page.id))).rotate().toBuffer({ resolveWithObject: true }) : null
    if (at.page && !(inside(at.page.look) && (!at.page.mark || bands(at.page.mark).every(inside)))) throw new Error(`The page for ${key} isn't inside the picture`)
    for (const k of ['look', 'phone']) if (at[k] && !(Array.isArray(at[k][0]) ? at[k].every(inside) : inside(at[k]))) throw new Error(`The ${k} for ${key} isn't inside the picture`)
    if (at.mark && !bands(at.mark).every(inside)) throw new Error(`The mark for ${key} isn't inside the picture`)
    if (x.whole && (at.look || at.phone)) throw new Error(`${id} may only be shown whole`)
    const look = x.whole ? [0, 0, 1, 1] : at.look ?? (kind === 'ink' && x.zoom ? x.zoom : [0, 0, 1, 1])
    const flat = (r) => (Array.isArray(r[0]) ? r[0] : r), all = (r) => r[0] === 0 && r[1] === 0 && r[2] === 1 && r[3] === 1
    const shape = async (r, widths, img_ = img, x_ = x, m_ = at.mark) => { const c = all(r) && x_.sizes ? { w: x_.width, h: x_.height, sizes: x_.sizes } : await cut(img_, r, widths, write); const marks = bands(m_).flatMap((m) => { const on = markIn(m, r); return on ? [on] : [] }); return { ...c, ...(marks.length ? { marks } : {}), max: Math.min(c.w, x_.max ? Math.round(x_.max * Math.max(...(Array.isArray(r[0]) ? r : [r]).map((q) => q[2]))) : Infinity) } }
    const p = { id, own: await ownColor(img), kind: x.kind, alt: str(at.alt) || str(x.alt) || [x.title, x.caption].map(str).filter(Boolean).join('. '), title: str(x.title), wide: around ? { ...await shape(at.page.look, WIDE, around, page, at.page.mark), page: page.id } : await shape(look, WIDE), phone: await shape(x.whole ? look : at.phone ?? (at.look && kind !== 'ink' ? look : phonePart(flat(look), W, H)), PHONE) }
    made.set(key, p); return p
  }
  const kindOf = (s) => { const k = /^(ink|face|place)\b/.exec(str(s.kind))?.[1]; return k ?? (s.find ? (pics.get(s.find)?.kind === 'Record' ? 'ink' : 'place') : 'words') }
  // A photo's own title stands in for a caption nobody wrote, unless the words beside it already say it. A record's own words are its caption.
  const caption = (s, p, kind) => words(s.caption, 'A caption') || (p && kind !== 'ink' && p.title.length <= 80 && saysMore(p.title, s.words) ? (s.label === 'Probably' ? p.title.replace(/^Probably (\p{Lu})/u, '$1') : p.title) : '')
  const lines = (t, where) => words(t, where).split(/\s+\/\s+/).filter(Boolean)

  for (const s of (story.chapters ?? []).flatMap((c) => c.screens ?? [])) for (const id of [...(s.people ?? []), ...(s.hosted?.people ?? [])]) if (!byId.has(id)) throw new Error(`The story lists somebody who isn't in the family file (${id})`)
  // Which crop a screen gets. One that says what it's `for` goes with the words that say it, so moving two screens round never swaps their pictures.
  const cropFor = (s, nth, where) => {
    const said = `${str(s.ink_words)} ${plain(s.words)}`, mine = Object.keys(looks).filter((k) => k === s.find || k.startsWith(`${s.find}#`)), named = mine.find((k) => looks[k].for && said.includes(looks[k].for))
    if (named) return named
    const next = nth > 1 && looks[`${s.find}#${nth}`] ? `${s.find}#${nth}` : s.find
    if (!looks[next]?.for) return next
    warn(`${where} shows a page with crops for other words. It's shown without one`); return `${s.find}#none`
  }
  const chapters = [], used = new Map(), times = new Map()
  for (const c of story.chapters ?? []) {
    if (!Number.isInteger(c.year)) throw new Error('A chapter has no year')
    // One line down to today, or two that meet on the way.
    const from = [c.line ?? []].flat(); if (from.length > 2) throw new Error(`${c.year} has more than two lines`)
    for (const id of from) if (!byId.has(id)) throw new Error(`The line for ${c.year} starts with somebody who isn't in the family file (${id})`)
    const again = used.get(c.year) ?? 0; used.set(c.year, again + 1)
    const screens = []
    let last = null // the picture before this one, so a held one isn't made or shown twice
    for (const [i, raw] of (c.screens ?? []).entries()) {
      const where = `Screen ${i + 1} of ${c.year}`
      const s = screenFor(raw, hosted, where), kind = kindOf(s)
      const nth = s.find ? (times.get(s.find) ?? 0) + 1 : 0, key = s.find ? cropFor(s, nth, where) : null
      if (s.find) times.set(s.find, nth)
      // The same page twice is one picture held, unless somebody picked another part of it for this screen.
      const same = !!last && (s.hold === true || /held/.test(str(s.kind)) || (!!s.find && s.find === last.find)) && (s.find ?? null) === (last.find ?? null), hold = same && key === last.key
      const p = s.find && !hold ? await picture(s.find, where, kind, key) : null
      // A second picture beside the first, like a couple. A screen's hosted version never brings the private one's along.
      const by = p && s.also?.find ? { pic: await picture(s.also.find, where, kind), caption: words(s.also.caption, 'A caption') } : null
      const label = str(s.label).replace('’', "'")
      if (label && !LABELS.includes(label)) throw new Error(`${where}: "${label}" isn't one of the four labels`)
      if (count(s.words) > MOST_WORDS) warn(`${where} has ${count(s.words)} words. ${MOST_WORDS} is the most`)
      if (!same && last && kind === 'ink' && last.kind === 'ink' && !str(s.why)) warn(`${where} is a second record in a row, with no reason given`)
      const text = linkNames(words(s.words, where), s.people, byId, (id) => warn(`${where}: two people share a first name, so nobody is linked (${id})`))
      // A record's own words go under its picture. Without the picture they'd have nothing to stand under.
      const ink = !hosted || s.find ? lines(s.ink_words, where) : []
      if (text || p || ink.length) screens.push({ kind: p || hold ? kind : 'words', ...(hold ? { hold: true } : {}), ...(p ? { pic: p, caption: caption(s, p, kind) } : {}), ...(by ? { also: by } : {}), words: text, ...(ink.length ? { ink } : {}), ...(label ? { label } : {}), ...(str(s.source) ? { source: words(s.source, `The source of ${where}`) } : {}) })
      last = { find: s.find ?? null, kind, key }
    }
    if (screens.length) chapters.push({ id: again ? `${c.year}-${again + 1}` : `${c.year}`, year: c.year, title: words(c.title, `The title of ${c.year}`), screens, ...(c.line ? { line: c.line } : {}) })
  }
  const c = story.cover, front = c && hosted && c.hosted ? { ...c.hosted } : c
  const shown = front?.find ? await picture(front.find, 'The cover', 'face', looks.cover ? 'cover' : front.find) : null
  // What the cover's picture is and isn't goes wherever the picture goes.
  const cover = shown && { ...shown, ...((str(front.kind) || (pics.get(front.find)?.kind === 'Photo' && pics.get(front.find).people?.length ? 'face' : '')).startsWith('face') ? { faces: true } : {}), ...(str(front.caption) ? { caption: words(front.caption, "The cover's caption") } : {}) }
  const done = { format: 1, title: words(story.title, 'The title'), opening: words(story.opening, 'The opening'), cover, chapters }

  // The last look before it's written. This is what the promise rests on, so it reads the finished words and not the steps above.
  const text = JSON.stringify(done), has = (t) => text.includes(JSON.stringify(t).slice(1, -1))
  if (hosted) for (const c of story.chapters ?? []) for (const s of c.screens ?? []) {
    if (!s.hosted) continue
    if (s.find && s.hosted.find !== s.find && !pics.has(s.find) && has(s.find)) throw new Error(`The hosted story still has a private picture from ${c.year}`)
    if (s.also?.find && !pics.has(s.also.find) && has(s.also.find)) throw new Error(`The hosted story still has a private picture from ${c.year}`)
    // The public words may repeat the private ones and say more, so only words the public version leaves out count.
    if (s.hosted.words && str(s.words) && !plain(s.hosted.words).includes(plain(s.words)) && plain(text).includes(JSON.stringify(plain(s.words)).slice(1, -1))) throw new Error(`The hosted story still has private words from ${c.year}`)
  }
  // The folder's name comes from what's in it, so the same name always means the same words and the same cuts.
  const folder = `parts/view_summary-${createHash('sha256').update(text).digest('hex').slice(0, 10)}`
  mkdirSync(path.join(out, folder), { recursive: true })
  writeFileSync(path.join(out, folder, 'story.json'), text)
  if (hosted) writeFileSync(path.join(out, folder, 'hosted-ok'), '')
  return `${folder}/`
}
