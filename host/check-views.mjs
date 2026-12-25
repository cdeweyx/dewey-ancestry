// The views' own files: maps must be our own drawn ones, byte for byte, and the Summary must hold nothing from a private screen.
//   node check-views.mjs <built site> <data folder>
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
const [, , SITE, DATA] = process.argv, wrong = [], note = [], read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = path.join(d, n); return n.startsWith('.') ? [] : statSync(f).isDirectory() ? walk(f) : [f] }) : []), sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex'), rel = (f) => path.relative(SITE, f)
const files = walk(SITE), parts = path.join(SITE, 'parts'), folders = existsSync(parts) ? readdirSync(parts).filter((n) => !n.startsWith('.')) : []

const story = path.join(DATA, 'stories/finished/summary.json'), finds = read(path.join(DATA, 'finds/finds.json')), at = new Map(finds.items.map((x) => [x.id, x]))
const mark = new Map([...finds.items.map((x) => [x.id, x.where === 'hosted too' && !x.hosting]), ...(finds.sections ?? []).flatMap((s) => [...(s.named ?? []), ...(s.census?.pages ?? [])].map((y) => [y.id, s.where === 'hosted too' && y.where === 'hosted too' && !s.hosting]))])

// 1. Everything in parts is a copy of a file in our own parts folder. A new view, or a file from anywhere else, stops here until somebody has looked.
const KNOWN = { flight: ['parts/flight', 'flight/next'], landing: ['parts/landing'], records: ['parts/records'], view_artifacts: ['parts/views/artifacts'], view_places: ['parts/views/places'], view_timeline: ['parts/views/timeline'], view_tree: ['parts/views/tree'], view_summary: [] }
const says = (x, out = new Set()) => { if (typeof x === 'string') out.add(x); else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (!Array.isArray(x)) out.add(k); says(v, out) } return out }
// Strips cut out of scans while the site is packed: a cuts folder beside the view's lists, which say what each is from. check-strips.py looks at the pictures themselves.
const asks = (x, all = []) => { if (x && typeof x === 'object') { if (typeof x.picture === 'string' && x.cuts) all.push(x); Object.values(x).forEach((y) => asks(y, all)) } return all }, plain = (x) => (Array.isArray(x) ? x.map(plain) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'cuts').map(([k, y]) => [k, plain(y)])) : x)
const count = {}; let strips = 0
for (const n of folders) {
  const kind = n.replace(/-[0-9a-f]{10}$/, ''), from = KNOWN[kind]
  if (!from) { wrong.push(`parts/${n} is a kind of folder I don't know`); continue }
  const ours = from.flatMap((d) => walk(path.join(DATA, d))), sums = new Set(ours.map(sum)); count[kind] = 0
  for (const f of walk(path.join(parts, n))) {
    count[kind]++; const base = path.basename(f)
    if (base === 'hosted-ok') continue
    if (kind === 'view_summary') { if (base !== 'story.json') wrong.push(`${rel(f)} isn't the Summary's story, and nothing else belongs there`); continue }
    if (/^view_/.test(kind) && path.basename(path.dirname(f)) === 'cuts') { strips++; if (!/^[0-9a-f]{16}-\d+\.webp$/.test(base)) wrong.push(`${rel(f)} isn't named like a strip`); continue }
    if (sums.has(sum(f))) continue
    // The builder takes held ids out of a view's list, so a list may say less than ours, and never more.
    const mine = base.endsWith('.json') && ours.filter((x) => path.basename(x) === base)
    if (mine?.length) { const all = new Set(mine.flatMap((x) => [...says(read(x))])), extra = [...says(plain(read(f)))].filter((s) => !all.has(s)); if (extra.length) wrong.push(`${rel(f)} says ${extra.length} things our own copy doesn't`); continue }
    wrong.push(`${rel(f)} isn't the same as any file in ${from.join(' or ')}. Either it's from somewhere else, or ours changed after the build`)
  }
  const here = path.join(parts, n), listed = new Set()
  for (const x of walk(here).filter((f) => f.endsWith('.json') && kind.startsWith('view_') && kind !== 'view_summary').flatMap((f) => asks(read(f)))) { if (mark.get(x.picture) !== true) wrong.push(`parts/${n} has a strip of ${x.picture}, and that isn't marked to go up`); for (const c of x.cuts) for (const z of c.sizes) { listed.add(path.join(here, z.src)); if (!existsSync(path.join(here, z.src))) wrong.push(`parts/${n} lists a strip that isn't there: ${z.src}`) } }
  for (const f of walk(path.join(here, 'cuts'))) if (!listed.has(f)) wrong.push(`${rel(f)} is a strip nothing asks for`)
  if (!existsSync(path.join(parts, n, 'hosted-ok'))) wrong.push(`parts/${n} isn't marked for hosting`)
}

// 2. The Summary. Where a screen has a public version, nothing of the private one may be anywhere in the copy: not its picture, its id or its words.
const tidy = (t) => String(t ?? '').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\["n/]/g, ' ').replace(/[‘’]/g, "'").replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{N}']+/gu, ' ').toLowerCase().trim()
const said = (s) => [s?.words, s?.ink_words, s?.caption, s?.source].flatMap((t) => String(t ?? '').split(/(?<=[.!?])\s+|\s+\/\s+/)).map(tidy).filter((t) => t.split(' ').length >= 3)
let hidden = 0, screens = 0
if (folders.some((n) => /^view_summary-/.test(n))) {
  if (!existsSync(story)) wrong.push('The copy has a Summary, and its story isn’t in stories/finished to compare it with')
  else {
    const all = read(story), text = files.filter((f) => /\.(html|js|css|json|svg|txt|webmanifest)$/.test(f)).map((f) => { const raw = readFileSync(f, 'utf8'); return { f, raw, words: tidy(raw) } }), told = files.filter((f) => /view_summary-[^/]*\/story\.json$/.test(f)).map(read)
    for (const [where, s] of [['the cover', all.cover], ...all.chapters.flatMap((c) => c.screens.map((s, i) => [`screen ${i + 1} of ${c.year}`, s]))]) {
      if (!s) continue; screens++
      if (where !== 'the cover' && s.hosted === undefined) { wrong.push(`${where} doesn't say what goes online`); continue }
      const shows = s.hosted ? s.hosted.find : s.find
      if (shows && mark.get(shows) !== true) wrong.push(`${where} shows ${shows} online, and that isn't marked to go up`)
      if (!s.hosted) continue
      hidden++; const own = said(s.hosted).join(' | '), secret = said(s).filter((t) => !own.includes(t)), name = s.find && s.find !== s.hosted.find && mark.get(s.find) !== true ? s.find : null
      const pic = name && at.get(name)?.file && path.join(DATA, 'finds', at.get(name).file), print = pic && existsSync(pic) ? sum(pic).slice(0, 12) : null
      for (const { f, raw, words } of text) { if (name && raw.includes(name)) wrong.push(`${rel(f)} names the private picture of ${where} (${name})`); for (const t of secret) if (words.includes(t)) wrong.push(`${rel(f)} has private words from ${where}: ${t.split(' ').length} words, "${t.split(' ').slice(0, 4).join(' ')}…"`) }
      if (print) for (const f of files) if (path.basename(f).startsWith(print) || (/\.(jpe?g|png|webp)$/i.test(f) && statSync(f).size === statSync(pic).size && sum(f).startsWith(print))) wrong.push(`${rel(f)} is the private picture of ${where}`)
    }
    const ids = told.flatMap((t) => [t.cover, ...t.chapters.flatMap((c) => c.screens.map((s) => s.pic))]).filter(Boolean).flatMap((p) => [p.id, p.wide?.page, p.phone?.page]).filter(Boolean)
    for (const id of new Set(ids)) if (mark.get(id) !== true && !/^(face|own|living|you)|^p\d+$/.test(id)) wrong.push(`The Summary shows ${id}, and that isn't marked to go up`)
    note.push(`The Summary: ${screens} screens checked with the cover, ${hidden} with a private version, ${new Set(ids).size} pictures shown`)
  }
}
console.log(`parts: ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`)
if (strips) note.push(`${strips} strips cut out of scans, in the views' cuts folders`)
for (const x of note) console.log('note ', x); for (const x of [...new Set(wrong)].sort()) console.log('WRONG', x); process.exit(wrong.length ? 1 : 0)
