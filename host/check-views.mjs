// The views' own files: maps must be our own drawn ones, byte for byte, and the Summary must hold nothing from a private screen.
//   node check-views.mjs <built site> <data folder> [a folder with sharp installed]
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { filmApart, lineFor, notCleared } from './check-film.mjs'
import { strangers } from './check-look.mjs'
import { labelled, townsIn } from './check-towns.mjs'
const [, , SITE, DATA] = process.argv, wrong = [], note = [], read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const walk = (d) => (existsSync(d) ? readdirSync(d).flatMap((n) => { const f = path.join(d, n); return n.startsWith('.') ? [] : statSync(f).isDirectory() ? walk(f) : [f] }) : []), sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex'), rel = (f) => path.relative(SITE, f)
const files = walk(SITE), parts = path.join(SITE, 'parts'), folders = existsSync(parts) ? readdirSync(parts).filter((n) => !n.startsWith('.')) : []

// The mark for hosting is an empty file. One with something in it would go up, and anybody signed in could read it.
for (const f of files) if (path.basename(f) === 'hosted-ok' && statSync(f).size) wrong.push(`${rel(f)} has something in it. The mark for hosting is an empty file`)

const story = path.join(DATA, 'stories/finished/summary.json'), finds = read(path.join(DATA, 'finds/finds.json')), at = new Map(finds.items.map((x) => [x.id, x]))
const mark = new Map([...finds.items.map((x) => [x.id, x.where === 'hosted too' && !('hosting' in x)]), ...(finds.sections ?? []).flatMap((s) => [...(s.named ?? []), ...(s.census?.pages ?? [])].map((y) => [y.id, s.where === 'hosted too' && y.where === 'hosted too' && !s.hosting]))])

// The family's own pictures, under the ids the site gives them, each with its own yes.
const familyYes = new Set(); { const F = read(path.join(DATA, 'family/family.json')), yes = (x) => x?.where === 'hosted too' && !('hosting' in x); for (const p of [...F.people, ...(F.relatives ?? [])]) { if (yes(p.photo)) familyYes.add(`face-${p.id}`); for (const [i, m] of (p.photo?.more ?? []).entries()) if (yes(m)) familyYes.add(`more-${p.id}-${i}`); for (const [i, g] of (p.pages ?? []).entries()) if (yes(g)) familyYes.add(`page-${p.id}-${i}`) } }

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
    // Before anything else, since our own list has the labels: one nobody made again is the same as ours, and that's the one to stop.
    const list = kind === 'landing' && rel(f) === `parts/${n}/index.js`
    if (list) { const no = labelled(townsIn(readFileSync(f, 'utf8'))); if (no) wrong.push(`${rel(f)} ${no}`) }
    if (sums.has(sum(f))) continue
    // The builder takes held ids out of a view's list, so a list may say less than ours, and never more.
    const mine = base.endsWith('.json') && ours.filter((x) => path.basename(x) === base)
    if (mine?.length) { const all = new Set(mine.flatMap((x) => [...says(read(x))])), extra = [...says(plain(read(f)))].filter((s) => !all.has(s)); if (extra.length) wrong.push(`${rel(f)} says ${extra.length} things our own copy doesn't`); continue }
    if (list) {
      const own = townsIn(readFileSync(path.join(DATA, 'parts/landing/index.js'), 'utf8')), here = townsIn(readFileSync(f, 'utf8'))
      if (readFileSync(f, 'utf8') !== `LANDINGS(${JSON.stringify(here)})\n`) wrong.push(`${rel(f)} has more in it than its list of towns`)
      for (const [id, x] of Object.entries(here ?? {})) { const all = says(own?.[id]), extra = [...says(x)].filter((s) => !all.has(s)); if (extra.length) wrong.push(`${rel(f)} says ${extra.length} things about one town our own list doesn't`) }
      continue
    }
    wrong.push(`${rel(f)} isn't the same as any file in ${from.join(' or ')}. Either it's from somewhere else, or ours changed after the build`)
  }
  const here = path.join(parts, n), listed = new Set()
  for (const x of walk(here).filter((f) => f.endsWith('.json') && kind.startsWith('view_') && kind !== 'view_summary').flatMap((f) => asks(read(f)))) { if (mark.get(x.picture) !== true) wrong.push(`parts/${n} has a strip of ${x.picture}, and that isn't marked to go up`); for (const c of x.cuts) for (const z of c.sizes) { listed.add(path.join(here, z.src)); if (!existsSync(path.join(here, z.src))) wrong.push(`parts/${n} lists a strip that isn't there: ${z.src}`) } }
  for (const f of walk(path.join(here, 'cuts'))) if (!listed.has(f)) wrong.push(`${rel(f)} is a strip nothing asks for`)
  if (!existsSync(path.join(parts, n, 'hosted-ok'))) wrong.push(`parts/${n} isn't marked for hosting`)
}
const lists = folders.filter((n) => /^landing-/.test(n) && existsSync(path.join(parts, n, 'index.js'))).length; if (lists !== 1) wrong.push(`The copy has ${lists} lists of towns, and it should have one`)

// 2. The Summary. Where a screen has a public version, nothing of the private one may be anywhere in the copy: not its picture, its id or its words.
const tidy = (t) => String(t ?? '').replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\["n/]/g, ' ').replace(/[‘’]/g, "'").replace(/<[^>]*>/g, ' ').replace(/[^\p{L}\p{N}']+/gu, ' ').toLowerCase().trim()
const said = (s) => [s?.words, s?.ink_words, s?.caption, s?.source].flatMap((t) => String(t ?? '').split(/(?<=[.!?])\s+|\s+\/\s+/)).map(tidy).filter((t) => t.split(' ').length >= 3)
let hidden = 0, screens = 0
// The new Summary, "How We Got Here", is a list of steps. Each picture needs its own yes, and the copy may say what our own steps say and nothing more: no note to ourselves, no list of sources.
const told2 = files.filter((f) => /view_summary-[^/]*\/story\.json$/.test(f)).map((f) => [f, read(f)]).filter(([, t]) => Array.isArray(t.steps)), base = path.join(DATA, 'stories/finished')
for (const [f, t] of told2) {
  const src = path.join(base, 'steps.json'), looks = path.join(base, 'steps-looks.json'); if (!existsSync(src)) { wrong.push('The copy has the new Summary, and its steps aren’t in stories/finished to compare it with'); continue }
  const ours = read(src), look = existsSync(looks) ? read(looks) : {}, TOP = ['format', 'title', 'names', 'steps'], STEP = ['kind', 'big', 'faces', 'photo', 'lines', 'places', 'bold', 'quiet', 'words', 'note', 'unsure', 'together', 'people', 'at', 'old', 'leads'], tell = (k, ok, where) => { for (const x of Object.keys(k)) if (!ok.includes(x)) wrong.push(`${where} has "${x}", and I don't know what that is`) }
  tell(t, TOP, 'The Summary'); if (t.steps.length !== ours.steps.length) wrong.push(`The Summary has ${t.steps.length} steps and ours has ${ours.steps.length}`)
  for (const n of t.names ?? []) { tell(n, ['id', 'name'], 'A name'); if (!ours.names.includes(n.name)) wrong.push('The Summary has a name at the top that ours doesn\'t') } if (t.title !== ours.title) wrong.push('The Summary\'s title isn\'t ours')
  const shown = new Set(); let texts = 0
  t.steps.forEach((s, i) => { const o = ours.steps[i], where = `Step ${i + 1}`; if (!o) return; tell(s, STEP, where); for (const b of s.big ?? []) tell(b, ['text', 'year', 'id'], where); const look1 = look[s.at] ?? look[s.old], same = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) wrong.push(`${where}'s ${what} aren't the ones in ours`) }
    same('large words', (s.big ?? []).map((b) => tidy(b.text)), (o.big ?? []).map(tidy)); same('faces', (s.faces ?? []).map((x) => x.id), (o.faces ?? []).map((x) => x.find)); same('photo', s.photo?.id ?? null, o.photo?.find ?? null); same('lines of a record', (s.lines ?? []).map((x) => x.id), (look1?.lines ?? []).map(() => look1.find)); same('bold words', tidy(s.bold), tidy(o.bold)); same('words', tidy(s.words), tidy(o.words)); same('years', (s.big ?? []).map((b) => b.year ?? null), (s.big ?? []).map((_, k) => (s.leads && o.years?.[k]) || null))
    for (const n of s.leads ?? []) if (!Number.isInteger(n) || !t.names?.[n]) wrong.push(`${where} leads to a name that isn't there`)
    tell(s.photo ?? {}, ['id', 'alt', 'caption', 'own', 'w', 'h', 'sizes'], where); for (const x of s.faces ?? []) tell(x, ['id', 'person', 'name', 'words', 'sizes'], where); for (const x of s.lines ?? []) tell(x, ['id', 'alt', 'w', 'h', 'sizes'], where)
    const may = new Set([...says({ ...o, sources: undefined, record: undefined }), ...says(look), ...finds.items.map((x) => x.title)].map(tidy)); may.add(tidy([o.source, o.doubt].filter(Boolean).join(' '))); if (s.photo && at.get(s.photo.id)?.alt) may.add(tidy(at.get(s.photo.id).alt))
    for (const x of [...(s.big ?? []).flatMap((b) => [b.text, b.year]), ...(s.places ?? []), s.bold, s.words, s.note, s.photo?.alt, s.photo?.caption, ...(s.faces ?? []).flatMap((x) => [x.name, x.words]), ...(s.lines ?? []).map((x) => x.alt)]) if (tidy(x)) { texts++; if (!may.has(tidy(x))) wrong.push(`${where} says something ours doesn't: "${tidy(x).split(' ').slice(0, 5).join(' ')}…"`) }
    for (const x of [...(s.faces ?? []), ...(s.lines ?? []), ...(s.photo ? [s.photo] : [])]) { shown.add(x.id); if (mark.get(x.id) !== true && !(familyYes.has(x.id))) wrong.push(`${where} shows ${x.id}, and that isn't marked to go up`); if (!x.sizes?.length) wrong.push(`${where}: ${x.id} has no picture`); for (const z of x.sizes ?? []) if (!existsSync(path.join(SITE, z.src))) wrong.push(`${where}: the picture of ${x.id} isn't in the copy (${z.src})`) } })
  note.push(`The new Summary: ${t.steps.length} steps, ${texts} pieces of text compared with ours, ${shown.size} pictures checked for their own yes`)
}
// Or it's a film, from its own folder. A copy has one Story, and when our folder has a film it's that one.
const films = files.filter((f) => /view_summary-[^/]*\/story\.json$/.test(f)).map(read).filter((t) => Array.isArray(t.shots)), own = path.join(base, 'film/film.json'), ruled = path.join(DATA, 'site-content/picture-rules.json'), sayso = path.join(DATA, 'site-content/film-pictures.json')
if (folders.filter((n) => /^view_summary-/.test(n)).length > 1) wrong.push('The copy has more than one Story')
if (!films.length && told2.length && existsSync(own)) wrong.push('Our Story is a film now, and the copy still has the steps')
for (const t of films) {
  const list = existsSync(ruled) ? read(ruled).rules : null, rules = new Set(Array.isArray(list) ? list.map((x) => x.id) : [])
  if (!rules.size) wrong.push("Can't read which pictures may only be shown whole (site-content/picture-rules.json), so nobody can say the film keeps to them")
  const ours = existsSync(own) ? read(own) : null, may = existsSync(sayso) ? read(sayso) : null, F = read(path.join(DATA, 'family/family.json')), mine = (k) => path.join(path.dirname(own), ours.pics[k].file)
  const person = (id) => { const x = [...F.people, ...(F.relatives ?? [])].find((p) => p.id === id)?.photo; return x?.where === 'hosted too' && !('hosting' in x) }
  wrong.push(...filmApart(t, ours, { goes: (id) => mark.get(id), whole: (id) => rules.has(id), has: (src) => existsSync(path.join(SITE, src)), cleared: (k) => notCleared(lineFor(may, k), { sum: existsSync(mine(k)) ? sum(mine(k)) : null, goes: (id) => mark.get(id), person }) }))
  const { wrong: odd, seen } = await strangers(t, ours ?? {}, { site: SITE, from: (o) => (o.find ? at.get(o.find)?.file && path.join(DATA, 'finds', at.get(o.find).file) : path.join(path.dirname(own), o.file)) }); wrong.push(...odd)
  note.push(`The film's pictures: ${seen.looks} files look like ours, ${seen.far} apart at most, and ${seen.maps} pictures of the map compared byte for byte`)
  note.push(`The Story is a film: ${t.shots.length} shots with ${t.shots.flatMap((x) => x.says ?? []).length} lines compared with ours, ${Object.keys(t.pics).length} pictures checked for their own yes`)
}
if (!told2.length && !films.length && folders.some((n) => /^view_summary-/.test(n))) {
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
