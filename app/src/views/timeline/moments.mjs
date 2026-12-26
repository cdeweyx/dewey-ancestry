// Puts the moments that passed their second read where the site picks them up: parts/views/timeline/moments.json in the data folder.
//   node app/src/views/timeline/moments.mjs [another data folder]
// The words come from stories/finished in the data folder and nowhere else, and it copies only what the page shows. Then it looks through the last hosted build, and only when no
// picture that stays on this Mac is in there does it mark the folder for hosting. It prints ids and counts, never a word of a moment.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATA } from '../../../../tools/site/data-folder.mjs'
import { livingIn, note, unsureWrong } from '../../../../tools/site/unsure.mjs'

const HOSTED = 'hosted too'
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))

/** A caption says only what the picture shows. A source lists records one after another, so it's the one from the moment's year, or the first. The rest backs up the words. */
export function pictured(source, year) {
  const all = source.split(/(?<=[a-z]{3}|\d)\. (?=[A-Z\d])/), one = all.find((s) => new RegExp(`\\b${year}\\b`).test(s)) ?? all[0]
  return one.replace(/, and .*$/s, '').replace(/^(\d{4}) and (\d{4}) censuses/, (_, a, b) => `${b === String(year) ? b : a} census`).replace(/\.$/, '')
}
/** How a moment's picture may be shown, from the writer's note. A note about showing or linking that isn't one of these stops the copy, so a rule can't be missed. */
export function ruleIn(note) {
  const s = String(note ?? '').replace(/\u2019/g, "'")
  if (/never show it|never link|don't show it\b/i.test(s)) return 'words'
  if (/(don't|never) show the whole page|only (use )?the cut strip|show only this picture, never the whole page/i.test(s)) return 'strip'
  if (/\b(show|shown|showing|link|linked)\b/i.test(s)) throw new Error("its note says something about showing it that this script doesn't know")
  return null
}
/** Every picture in the finds list, those kept in a section too: its file, and whether it may go online. */
export function picturesIn(finds) {
  const all = new Map((finds.items ?? []).map((x) => [x.id, { file: x.file, online: x.where === HOSTED && !x.hosting }]))
  for (const s of finds.sections ?? []) for (const x of [...(s.named ?? []), ...(s.census?.pages ?? [])]) if (x.id && x.file) all.set(x.id, { file: x.file, online: s.where === HOSTED && !s.hosting })
  return all
}
/** Only what the page shows. Where a record is, its address and the notes stay behind. */
export function cleanMoments(list, people, pictures, living = new Set()) {
  const seen = new Set(), wrong = unsureWrong({ moments: { moments: list } }, living)
  const moments = list.map((m) => {
    const bad = (why) => wrong.push(`${m.id}: ${why}`)
    if (!m.id || seen.has(m.id)) bad('the id is missing or used twice'); seen.add(m.id)
    if (!Number.isInteger(m.year)) bad('no year')
    if (!m.title || !m.text) bad('no title or no words')
    for (const id of m.people ?? []) if (!people.has(id)) bad(`${id} isn't in the family file`)
    if (m.picture && !pictures.has(m.picture)) bad("its picture isn't in the finds list")
    if (/politis|\b\d{3}-\d{2}-\d{4}\b/i.test(JSON.stringify([m.title, m.text, m.place, m.date, m.source]))) bad('it has words that never go on the site')
    if (/https?:|\/Users\//.test(JSON.stringify([m.title, m.text, m.place, m.date, m.source]))) bad('an address in its words')
    if (/\u2014/.test(m.title + m.text)) bad('an em dash')
    let show = null
    try { show = ruleIn(m.note) } catch (e) { bad(e.message) }
    if (show === 'words' && m.picture) bad('it has a picture, and its note says never to show one')
    return { id: m.id, year: m.year, date: m.date ?? '', title: m.title, text: m.text, people: m.people ?? [], ...note(m), picture: m.picture ?? null, place: m.place ?? '', ...(m.picture ? { source: pictured(String(m.source ?? ''), m.year) } : {}), ...(show ? { show } : {}) }
  })
  if (wrong.length) throw new Error(`\n- ${wrong.join('\n- ')}`)
  return moments
}
/** What in a hosted build should have stayed on this Mac: by a picture's id anywhere in its list, and by the file itself under any name. */
export function heldBackIn(site, finds, findsFolder) {
  const list = read(path.join(site, 'data/site.json'))
  if (list.hosted !== true) throw new Error("that isn't a hosted build")
  const files = existsSync(path.join(site, 'img')) ? readdirSync(path.join(site, 'img')) : [], ids = new Set()
  const walk = (x) => { if (Array.isArray(x)) x.forEach(walk); else if (x && typeof x === 'object') { if (typeof x.id === 'string' && x.sizes) ids.add(x.id); Object.values(x).forEach(walk) } }
  walk([list.people, list.relatives])
  return [...picturesIn(finds)].filter(([, x]) => !x.online).flatMap(([id, x]) => {
    const f = path.join(findsFolder, x.file), hash = existsSync(f) ? createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16) : null
    return ids.has(id) || (hash && files.some((n) => n.startsWith(hash))) ? [id] : []
  })
}

const isSmall = (x) => x === false || (Array.isArray(x) && x.length === 3 && x.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) && x[2] > 0)
const isPart = (x) => Array.isArray(x) && x.length === 4 && x.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) && x[2] > 0 && x[3] > 0
/** Which part of a scan the words are about, what a phone shows of it (one part, or a few under each other), and the lines that matter most. The marks every view shares are in
 *  stories/finished/summary-looks.json. This page's own are in parts/views/timeline-cuts.json, in the same shape, and win. Those can also say where the small picture in a phone's row looks: left, top and height, or `false` for a strip too thin to cut. A mark counts only for the very scan it was made on. */
export function looksFor(moments, looks, cuts, pictures, findsFolder) {
  return moments.map((m) => {
    const f = m.picture && pictures.get(m.picture)?.file, all = [cuts?.[m.picture], looks?.[m.picture]].filter((x) => x?.of), scan = f && path.join(findsFolder, f)
    if (!f || !all.length || !existsSync(scan)) return m
    const hash = createHash('sha256').update(readFileSync(scan)).digest('hex'), [a, b] = [0, 1].map((i) => (all[i] && hash.startsWith(all[i].of) ? all[i] : {}))
    const look = [a.look, b.look].find(isPart), phone = [a.phone, b.phone].map((x) => (isPart(x) ? [x] : x)).find((x) => Array.isArray(x) && x.length && x.every(isPart)), k = [a.mark, b.mark].find(isPart)
    const mark = look && k && [(k[1] - look[1]) / look[3], k[3] / look[3]].map((n) => +n.toFixed(4))
    return { ...m, ...(look && (look[2] < 1 || look[3] < 1) ? { look } : {}), ...(phone ? { phone } : {}), ...(mark && mark[0] >= -0.01 && mark[0] + mark[1] <= 1.01 ? { mark: [Math.max(0, mark[0]), mark[1]] } : {}), ...(isSmall(a.small) ? { small: a.small } : {}) }
  })
}
/** A source and a place in fewer words, for a phone: parts/views/timeline-short.json in the data folder, by the moment's id. They keep the rules every other word keeps. */
export function shorten(moments, short) {
  const wrong = Object.keys(short ?? {}).filter((id) => !moments.some((m) => m.id === id)).map((id) => `${id}: a short name for a moment that isn't there`)
  const out = moments.map((m) => {
    const { from, place } = short?.[m.id] ?? {}
    for (const s of [from, place]) if (s !== undefined && (typeof s !== 'string' || !s || /politis|\b\d{3}-\d{2}-\d{4}\b|https?:|\/Users\/|\u2014/i.test(s))) wrong.push(`${m.id}: a short name that can't go on the site`)
    return from || place ? { ...m, short: { ...(from ? { from } : {}), ...(place ? { place } : {}) } } : m
  })
  if (wrong.length) throw new Error(`\n- ${wrong.join('\n- ')}`)
  return out
}

/** Pictures with a rule in site-content/picture-rules.json are never cut, circled or pointed into, at any size, so each is marked to be shown whole. A list that can't be read stops the copy. */
export function keepWhole(moments, file) {
  if (!Array.isArray(file?.rules) || !file.rules.every((x) => x.id)) throw new Error('picture-rules.json has no list of rules')
  const ruled = new Set(file.rules.map((x) => x.id)), cut = moments.filter((m) => ruled.has(m.picture) && (m.look || m.phone || m.mark || Array.isArray(m.small)))
  if (cut.length) throw new Error(`\n- ${cut.map((m) => `${m.id}: its picture may never be cut`).join('\n- ')}`)
  return moments.map((m) => (ruled.has(m.picture) ? { ...m, whole: true } : m))
}

export function copyMoments(data) {
  const from = path.join(data, 'stories/finished')
  if (!existsSync(from)) throw new Error('there is no stories/finished in the data folder')
  const family = read(path.join(data, 'family/family.json')), finds = read(path.join(data, 'finds/finds.json')), pictures = picturesIn(finds)
  const files = readdirSync(from).filter((n) => /^moments.*\.json$/.test(n)).sort()
  const people = new Set([...family.people, ...(family.relatives ?? [])].map((p) => p.id)), marks = path.join(from, 'summary-looks.json'), cuts = path.join(data, 'parts/views/timeline-cuts.json'), short = path.join(data, 'parts/views/timeline-short.json')
  let moments = shorten(looksFor(cleanMoments(files.flatMap((n) => read(path.join(from, n)).moments), people, pictures, livingIn(family)), existsSync(marks) ? read(marks) : null, existsSync(cuts) ? read(cuts) : null, pictures, path.join(data, 'finds')), existsSync(short) ? read(short) : null)
  const rules = path.join(data, 'site-content/picture-rules.json')
  if (existsSync(rules)) moments = keepWhole(moments, read(rules))
  if (!moments.length) throw new Error('there are no moments in it')
  const out = path.join(data, 'parts/views/timeline'), to = path.join(out, 'moments.json'), mark = path.join(out, 'hosted-ok')
  mkdirSync(out, { recursive: true, mode: 0o700 }); rmSync(mark, { force: true })
  writeFileSync(`${to}.next`, JSON.stringify({ moments }), { mode: 0o600 }); renameSync(`${to}.next`, to)
  const site = path.join(data, 'site/hosted'), built = existsSync(path.join(site, 'data/site.json')), held = built ? heldBackIn(site, finds, path.join(data, 'finds')) : []
  if (built && !held.length) writeFileSync(mark, '')
  return { moments, built, held, macOnly: moments.filter((m) => m.picture && !pictures.get(m.picture).online).map((m) => m.id) }
}

if (import.meta.main) {
  try {
    const r = copyMoments(process.argv[2] ?? DATA), none = r.moments.filter((m) => !m.picture)
    console.log(`${r.moments.length} moments. Words alone: ${none.map((m) => m.id).join(', ') || 'none'}. Words alone online: ${r.macOnly.join(', ') || 'none more'}. Rules: ${r.moments.filter((m) => m.show).map((m) => `${m.id} ${m.show}`).join(', ') || 'none'}. Never cut: ${r.moments.filter((m) => m.whole).map((m) => m.id).join(', ') || 'none'}`)
    console.log(!r.built ? 'Not marked for hosting: there is no hosted build to look through' : r.held.length ? `Not marked for hosting. These stay on this Mac and are in the hosted build: ${r.held.join(', ')}` : 'Marked for hosting: nothing that stays on this Mac is in the hosted build')
    if (!r.built || r.held.length) process.exit(1)
  } catch (e) { console.error(`Stopped: ${e.message}`); process.exit(1) }
}
