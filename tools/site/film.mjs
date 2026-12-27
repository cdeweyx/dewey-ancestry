// The Story as a film, for the copies of the site that have one: shots, one after another, with one line said at each stop (app/src/views/summary/film.ts says what's in it).
// The list of shots comes from the data folder, and it's made fresh for each copy. A picture in the finds list has to be in that copy already, and one that isn't in the list needs
// a word on why it may go online, so nothing gets out by being in the film.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { plain } from './story.mjs'

const KINDS = ['window', 'map', 'photo', 'paper', 'type', 'sea'], CUES = { window: ['day', 'dusk', 'inside', 'pass', 'gleam', 'order', 'nobody', 'ram', 'push', 'run', 'morning'], map: ['night', 'day'], photo: ['tree'], paper: [], type: [], sea: ['night', 'evening'] }, MOST = 22, LONG = 140
const list = (v) => (Array.isArray(v) ? v : []), str = (v) => (typeof v === 'string' ? v.trim() : '')
const inside = (r) => Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === 'number' && n >= 0) && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001
const cams = (s) => [s.cam, s.from].filter(Boolean).flatMap((c) => [c, c.small].filter(Boolean))

/** What's wrong with a list of shots, in words. `find` says whether a picture in the finds list is in this copy, and `people` is everybody in the family file. */
export function filmWrong(film, { find, people, hosted = false }) {
  const bad = [], ids = new Set(people.map((p) => p.id)), lines = new Set(list(film.lines).map((l) => l.id)), pics = film.pics ?? {}, had = new Set()
  const words = (t, where) => {
    if (/[\u2013\u2014\u2015]/.test(t)) bad.push(`${where} has a dash`)
    if (/politis/i.test(t)) bad.push(`${where} has a name we don't use`)
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(t)) bad.push(`${where} has something like a Social Security number`)
    if (/\b(probably|maybe|perhaps|possibly)\b/i.test(t)) bad.push(`${where} isn't sure of itself`)
  }
  if (!str(film.title)) bad.push('The film has no title'); if (!list(film.shots).length) bad.push('The film has no shots')
  for (const [k, p] of Object.entries(pics)) {
    if (!str(p.alt) && !p.map) bad.push(`The picture ${k} doesn't say what's in it`)
    words(str(p.alt), `The picture ${k}`)
    if (p.find) { const x = find(p.find); if (!x) bad.push(hosted ? `The picture ${k} isn't going online (${p.find} isn't in this copy)` : `The picture ${k} isn't in the finds list (${p.find})`); else if (x.whole && p.crop) bad.push(`${p.find} may only be shown whole`) } else if (!str(p.file)) bad.push(`The picture ${k} has no file`); else if (hosted && !str(p.online)) bad.push(`The picture ${k} isn't in the finds list, and nothing says it may go online`)
    if (p.crop && !inside(p.crop)) bad.push(`The cut of ${k} isn't inside the picture`)
  }
  for (const l of list(film.lines)) if (l.over !== undefined && !(list(l.over).length === 2 && l.over.every(Number.isFinite) && l.over[0] >= 0 && l.over[0] < l.over[1] && l.over[1] <= .62)) bad.push(`The line ${l.id} has to be drawn by where the keys stop, so from and to are between 0 and .62`)
  for (const s of list(film.shots)) {
    const at = `“${s.at}”`
    if (!/^[a-z][a-z\d-]*$/.test(s.at ?? '')) bad.push(`${at} can't be an address`); if (had.has(s.at)) bad.push(`Two shots are called ${at}`); had.add(s.at)
    if (!KINDS.includes(s.kind)) { bad.push(`${at} is a kind of shot we don't have (${s.kind})`); continue }
    if (['window', 'photo', 'paper'].includes(s.kind) && !pics[s.pic]) bad.push(`${at} has no picture (${s.pic})`)
    if (s.opens !== undefined && !(s.kind === 'photo' && list(s.tree).length && !s.whole && Number.isFinite(s.opens) && s.opens > 0 && s.opens < 1)) bad.push(`${at} can't open out: it needs last names over a photo that may be cut, and a part of its height between 0 and 1`)
    if (s.press !== undefined && !(s.kind === 'paper' && pics[s.pic]?.opens && str(s.press) && s.press.length <= 18)) bad.push(`${at} can't have its own button: that needs a page that opens, and 1 to 18 letters`)
    if (s.kind === 'map') for (const x of list(s.stills)) for (const n of [x, `${x}-small`]) if (!pics[n]) bad.push(`${at} has no picture of the map called ${n}`)
    if (s.kind === 'map' && (!list(s.stills).length || !s.says?.[0]?.cam)) bad.push(`${at} doesn't say where the map is looked at from, or has no picture of it`)
    if (s.kind === 'type' && list(s.says).some((x) => (x.show ?? 0) > list(s.items).length)) bad.push(`${at} shows more names than it has`)
    words(str(s.caption), `The caption of ${at}`); words(str(s.press), `The button of ${at}`); for (const x of list(s.items)) words(x, at)
    if (!list(s.says).length) bad.push(`${at} says nothing`)
    for (const [n, x] of list(s.says).entries()) {
      const where = `${at}, line ${n + 1},`, t = plain(x.t), many = t.split(/\s+/).filter(Boolean).length
      words(t, where); words(str(x.unsure), where)
      if (!many) bad.push(`${where} has no words`); if (many > MOST) bad.push(`${where} has ${many} words, and ${MOST} is the most`); else if (t.length > LONG) bad.push(`${where} has ${t.length} letters, and ${LONG} is what fits over a picture on a phone`)
      for (const [, id] of str(x.t).matchAll(/\]\(([^)\s]+)\)/g)) if (!ids.has(id)) bad.push(`${where} opens a page nobody has (${id})`)
      if (x.cue && !CUES[s.kind].includes(x.cue)) bad.push(`${where} asks for something that kind of shot can't do (${x.cue})`)
      for (const b of [x.look, x.near, ...list(x.mark)]) if (b && !inside(b)) bad.push(`${where} points outside its picture`)
      for (const l of [...list(x.draw), ...list(x.bright)]) if (!lines.has(l)) bad.push(`${where} has a line that isn't on the map (${l})`)
      for (const c of cams(x)) if (![c.x, c.z, c.d].every(Number.isFinite)) bad.push(`${where} doesn't say where the map is looked at from`)
    }
  }
  return bad
}

/** Writes the film and its pictures into this copy, and says which folder it's in. `from` gives the file of a picture in the finds list, and `write` puts one in the site's own picture folder, where the last check looks at every file. */
export async function packFilm({ film, folder: own, ready, from, write, people, hosted = false, out }) {
  const byId = new Map(ready.map((x) => [x.id, x])), bad = filmWrong(film, { find: (id) => byId.get(id), people, hosted })
  if (bad.length) throw new Error(`The film isn't right:\n- ${bad.join('\n- ')}`)
  const pics = {}
  for (const [k, p] of Object.entries(film.pics)) {
    const at = p.find ? from(p.find) : path.join(own, p.file); if (!existsSync(at)) throw new Error(`The film's picture ${k} isn't there (${p.file ?? p.find})`)
    let img = sharp(readFileSync(at)).rotate(); if (p.trim) img = img.trim({ threshold: 24 })
    if (p.crop) { const { data, info } = await img.toBuffer({ resolveWithObject: true }), [x, y, w, h] = p.crop; img = sharp(data).extract({ left: Math.round(x * info.width), top: Math.round(y * info.height), width: Math.round(w * info.width), height: Math.round(h * info.height) }) }
    const x = await write(p.crop || p.trim ? await img.png().toBuffer() : at, list(p.widths).length ? p.widths : [900, 1800])
    pics[k] = { alt: str(p.alt), w: x.width, h: x.height, sizes: x.sizes, ...(p.find && p.opens ? { id: p.find } : {}), ...(p.ways ? { ways: p.ways } : {}), ...(p.eyes ? { eyes: p.eyes } : {}) }
  }
  const text = JSON.stringify({ format: 3, title: film.title, pics, lines: film.lines ?? [], shots: film.shots })
  const folder = `parts/view_summary-${createHash('sha256').update(text).digest('hex').slice(0, 10)}`
  mkdirSync(path.join(out, folder), { recursive: true }); writeFileSync(path.join(out, folder, 'story.json'), text)
  if (hosted) writeFileSync(path.join(out, folder, 'hosted-ok'), '')
  return `${folder}/`
}
