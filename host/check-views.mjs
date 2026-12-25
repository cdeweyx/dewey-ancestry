// The views' own files: maps must be our own drawn ones, byte for byte, and the Summary must say only our finished steps, with only pictures that may go up.
//   node check-views.mjs <built site> <data folder>
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
const [, , SITE, DATA] = process.argv, wrong = [], note = [], read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = path.join(d, n); return n.startsWith('.') ? [] : statSync(f).isDirectory() ? walk(f) : [f] }) : []), sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex'), rel = (f) => path.relative(SITE, f)
const files = walk(SITE), parts = path.join(SITE, 'parts'), folders = existsSync(parts) ? readdirSync(parts).filter((n) => !n.startsWith('.')) : []

const story = path.join(DATA, 'stories/finished/steps.json'), lines = path.join(DATA, 'stories/finished/steps-looks.json'), before = path.join(DATA, 'stories/finished/summary.json'), finds = read(path.join(DATA, 'finds/finds.json')), at = new Map(finds.items.map((x) => [x.id, x]))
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

// 2. The Summary. Every step is one of our finished ones, in the same order, and every picture in it may go up. The story before this one had screens
// with a private version, and nothing of those may be anywhere in the copy: not the picture, its id or its words, unless the finished steps say the same.
const tidy = (t) => String(t ?? '').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\["n/]/g, ' ').replace(/[‘’]/g, "'").replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{N}']+/gu, ' ').toLowerCase().trim()
const said = (s) => [s?.words, s?.ink_words, s?.caption, s?.source].flatMap((t) => String(t ?? '').split(/(?<=[.!?])\s+|\s+\/\s+/)).map(tidy).filter((t) => t.split(' ').length >= 3)
if (folders.some((n) => /^view_summary-/.test(n))) {
  if (!existsSync(story) || !existsSync(lines)) wrong.push('The copy has a Summary, and its finished steps aren’t in stories/finished to compare it with')
  else {
    const all = read(story), looks = read(lines), told = files.filter((f) => /view_summary-[^/]*\/story\.json$/.test(f)).map(read)
    const may = (id, where) => { if (mark.get(id) !== true) wrong.push(`${where} shows ${id} online, and that isn't marked to go up`) }
    all.steps.forEach((s, i) => { if (s.hosted !== undefined || s.private !== undefined) wrong.push(`Step ${i + 1} has a private version, and this check doesn't know how to read one`); for (const id of [s.photo?.find, ...(s.faces ?? []).map((x) => x.find)].filter(Boolean)) may(id, `Step ${i + 1}`) })
    for (const [k, l] of Object.entries(looks)) if (l?.find) may(l.find, `The lines for step ${k}`)
    // Every word in the copy's own story is one of ours. Names and labels are short, so each string is looked for whole.
    const ours = new Set([...says(all), ...says(looks)].map(tidy)), shown = new Set()
    if (told.length !== 1) wrong.push(`The copy has ${told.length} Summaries`)
    for (const t of told) {
      if (t.format !== 2 || !Array.isArray(t.steps)) { wrong.push('The Summary in the copy isn’t the one made of steps'); continue }
      if (t.steps.length !== all.steps.length) wrong.push(`The Summary has ${t.steps.length} steps, and ours has ${all.steps.length}`)
      if (tidy(t.title) !== tidy(all.title)) wrong.push('The Summary’s title isn’t ours')
      t.steps.forEach((s, i) => {
        const mine = all.steps[i] ?? {}, note = [mine.label, mine.source].map(tidy).filter(Boolean).join(' ')
        for (const [what, a, b] of [['bold words', s.bold, mine.bold], ['words', s.words, mine.words], ['source', s.note, note]]) if (tidy(a) !== tidy(b)) wrong.push(`Step ${i + 1}'s ${what} aren't the finished ones`)
        const rest = [...(s.big ?? []).map((x) => x.text), ...(s.places ?? []), ...(s.faces ?? []).flatMap((x) => [x.name, x.words]), s.photo?.caption].filter(Boolean)
        for (const x of rest) if (!ours.has(tidy(x))) wrong.push(`Step ${i + 1} has words that aren't in the finished steps (${tidy(x).split(' ').length} words)`)
        for (const x of [s.photo, ...(s.faces ?? []), ...(s.lines ?? [])]) if (x) { shown.add(x.id); may(x.id, `Step ${i + 1} in the copy`) }
      })
    }
    let hidden = 0
    if (existsSync(before)) {
      const was = read(before), text = files.filter((f) => /\.(html|js|css|json|svg|txt|webmanifest)$/.test(f)).map((f) => { const raw = readFileSync(f, 'utf8'); return { f, raw, words: tidy(raw) } }), now = all.steps.flatMap((s) => [s.bold, s.words, s.source, s.photo?.caption]).map(tidy).join(' | ')
      for (const [where, s] of [['the cover', was.cover], ...was.chapters.flatMap((c) => c.screens.map((s, i) => [`screen ${i + 1} of ${c.year}`, s]))]) {
        if (!s?.hosted) continue
        hidden++; const own = said(s.hosted).join(' | '), secret = said(s).filter((t) => !own.includes(t) && !now.includes(t)), name = s.find && s.find !== s.hosted.find && mark.get(s.find) !== true ? s.find : null
        const pic = name && at.get(name)?.file && path.join(DATA, 'finds', at.get(name).file), print = pic && existsSync(pic) ? sum(pic).slice(0, 12) : null
        for (const { f, raw, words } of text) { if (name && raw.includes(name)) wrong.push(`${rel(f)} names the private picture of ${where} (${name})`); for (const t of secret) if (words.includes(t)) wrong.push(`${rel(f)} has private words from ${where}: ${t.split(' ').length} words`) }
        if (print) for (const f of files) if (path.basename(f).startsWith(print) || (/\.(jpe?g|png|webp)$/i.test(f) && statSync(f).size === statSync(pic).size && sum(f).startsWith(print))) wrong.push(`${rel(f)} is the private picture of ${where}`)
      }
    }
    note.push(`The Summary: ${all.steps.length} steps the same as ours, ${shown.size} pictures shown, ${hidden} private screens of the one before looked for`)
  }
}
console.log(`parts: ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`)
if (strips) note.push(`${strips} strips cut out of scans, in the views' cuts folders`)
for (const x of note) console.log('note ', x); for (const x of [...new Set(wrong)].sort()) console.log('WRONG', x); process.exit(wrong.length ? 1 : 0)
