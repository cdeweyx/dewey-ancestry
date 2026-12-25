// Puts the moments that passed their second read where the site picks them up: parts/views/timeline/moments.json in the data folder.
//   node app/src/views/timeline/moments.mjs <the finished folder> [another data folder]
// It reads finished/ and nothing else, and copies only what the page shows. It prints ids and counts, never a word of a moment.
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATA } from '../../../../tools/site/data-folder.mjs'

const [from, data = DATA] = process.argv.slice(2), stop = (why) => { console.error(`Stopped, nothing was changed: ${why}`); process.exit(1) }
if (!from || path.basename(path.resolve(from)) !== 'finished' || !existsSync(from)) stop('give it the folder called finished')
const read = (f) => JSON.parse(readFileSync(f, 'utf8'))
const LABELS = ['On record', 'Probably', 'Family story', "We don't know"]
const family = read(path.join(data, 'family/family.json')), people = new Set([...family.people, ...(family.relatives ?? [])].map((p) => p.id))
const finds = new Set(read(path.join(data, 'finds/finds.json')).items.map((x) => x.id))
const files = readdirSync(from).filter((n) => /^moments.*\.json$/.test(n)).sort(), seen = new Set(), wrong = []
const moments = files.flatMap((n) => read(path.join(from, n)).moments).map((m) => {
  const bad = (why) => wrong.push(`${m.id}: ${why}`)
  if (!m.id || seen.has(m.id)) bad('the id is missing or used twice'); seen.add(m.id)
  if (!Number.isInteger(m.year)) bad('no year')
  if (!m.title || !m.text) bad('no title or no words')
  if (m.label && !LABELS.includes(m.label)) bad('a label we don’t use')
  for (const id of m.people ?? []) if (!people.has(id)) bad(`${id} isn’t in the family file`)
  if (m.picture && !finds.has(m.picture)) bad('its picture isn’t in the finds list')
  if (/politis|\b\d{3}-\d{2}-\d{4}\b/i.test(JSON.stringify([m.title, m.text, m.place, m.date]))) bad('it has words that never go on the site')
  if (/\u2014/.test(m.title + m.text)) bad('an em dash')
  return { id: m.id, year: m.year, date: m.date ?? '', title: m.title, text: m.text, people: m.people ?? [], label: m.label ?? null, picture: m.picture ?? null, place: m.place ?? '' }
})
if (!moments.length) stop('there are no moments in it')
if (wrong.length) stop(`\n- ${wrong.join('\n- ')}`)
const out = path.join(data, 'parts/views/timeline'), to = path.join(out, 'moments.json')
mkdirSync(out, { recursive: true, mode: 0o700 }); writeFileSync(`${to}.next`, JSON.stringify({ moments }), { mode: 0o600 }); renameSync(`${to}.next`, to)
console.log(`${moments.length} moments from ${files.join(', ')}, ${moments.filter((m) => !m.picture).length} with no picture${moments.some((m) => !m.picture) ? `: ${moments.filter((m) => !m.picture).map((m) => m.id).join(', ')}` : ''}`)
