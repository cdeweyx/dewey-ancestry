// Puts the moments that passed their second read where the site picks them up: parts/views/timeline/moments.json in the data folder.
//   node app/src/views/timeline/moments.mjs [another data folder]
// It reads stories/finished in the data folder and nothing else, and copies only what the page shows. Then it looks through the last hosted build, and only when no
// picture that stays on this Mac is in there does it mark the folder for hosting. It prints ids and counts, never a word of a moment.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATA } from '../../../../tools/site/data-folder.mjs'

const LABELS = ['On record', 'Probably', 'Family story', "We don't know"], HOSTED = 'hosted too'
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))

/** How a moment's picture may be shown, from the writer's note. A note about showing or linking that isn't one of these stops the copy, so a rule can't be missed. */
/** A caption says only what the picture shows, and a source lists what it shows first. The rest backs up the words. */
export const pictured = (source) => source.replace(/(?:, and |\. The ).*$/s, '')
export function ruleIn(note) {
  const s = String(note ?? '').replace(/\u2019/g, "'")
  if (/never show it|never link|don't show it\b/i.test(s)) return 'words'
  if (/(don't|never) show the whole page|only (use )?the cut strip/i.test(s)) return 'strip'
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
export function cleanMoments(list, people, pictures) {
  const seen = new Set(), wrong = []
  const moments = list.map((m) => {
    const bad = (why) => wrong.push(`${m.id}: ${why}`)
    if (!m.id || seen.has(m.id)) bad('the id is missing or used twice'); seen.add(m.id)
    if (!Number.isInteger(m.year)) bad('no year')
    if (!m.title || !m.text) bad('no title or no words')
    if (m.label && !LABELS.includes(m.label)) bad("a label we don't use")
    for (const id of m.people ?? []) if (!people.has(id)) bad(`${id} isn't in the family file`)
    if (m.picture && !pictures.has(m.picture)) bad("its picture isn't in the finds list")
    if (/politis|\b\d{3}-\d{2}-\d{4}\b/i.test(JSON.stringify([m.title, m.text, m.place, m.date, m.source]))) bad('it has words that never go on the site')
    if (/https?:|\/Users\//.test(JSON.stringify([m.title, m.text, m.place, m.date, m.source]))) bad('an address in its words')
    if (/\u2014/.test(m.title + m.text)) bad('an em dash')
    let show = null
    try { show = ruleIn(m.note) } catch (e) { bad(e.message) }
    if (show === 'words' && m.picture) bad('it has a picture, and its note says never to show one')
    return { id: m.id, year: m.year, date: m.date ?? '', title: m.title, text: m.text, people: m.people ?? [], label: m.label ?? null, picture: m.picture ?? null, place: m.place ?? '', ...(m.picture ? { source: pictured(String(m.source ?? '')) } : {}), ...(show ? { show } : {}) }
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

export function copyMoments(data) {
  const from = path.join(data, 'stories/finished')
  if (!existsSync(from)) throw new Error('there is no stories/finished in the data folder')
  const family = read(path.join(data, 'family/family.json')), finds = read(path.join(data, 'finds/finds.json')), pictures = picturesIn(finds)
  const files = readdirSync(from).filter((n) => /^moments.*\.json$/.test(n)).sort()
  const moments = cleanMoments(files.flatMap((n) => read(path.join(from, n)).moments), new Set([...family.people, ...(family.relatives ?? [])].map((p) => p.id)), pictures)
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
    console.log(`${r.moments.length} moments. Words alone: ${none.map((m) => m.id).join(', ') || 'none'}. Words alone online: ${r.macOnly.join(', ') || 'none more'}. Rules: ${r.moments.filter((m) => m.show).map((m) => `${m.id} ${m.show}`).join(', ') || 'none'}`)
    console.log(!r.built ? 'Not marked for hosting: there is no hosted build to look through' : r.held.length ? `Not marked for hosting. These stay on this Mac and are in the hosted build: ${r.held.join(', ')}` : 'Marked for hosting: nothing that stays on this Mac is in the hosted build')
    if (!r.built || r.held.length) process.exit(1)
  } catch (e) { console.error(`Stopped: ${e.message}`); process.exit(1) }
}
