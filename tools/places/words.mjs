// Puts checked writing into the Places view's folder: node tools/places/words.mjs
// Only stories/finished counts, never the drafts. Notes, claims and paths on this Mac are left behind.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { DATA } from '../site/data-folder.mjs'
import { checkShips } from './water.mjs'

const from = path.join(DATA, 'stories/finished')
const read = (n) => { const f = path.join(from, `${n}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null }
const chapter = (s) => ({ title: s.title, paragraphs: s.paragraphs.map((p) => (p.unsure ? { text: p.text, unsure: p.unsure } : p.text)), pictures: (s.pictures ?? []).map((p) => ({ find: p.find, caption: p.caption, after: p.after_paragraph })) })
const out = { places: {}, moves: [], crossings: null }, hardanger = read('hardanger'), crossings = read('crossings'), next = read('where-next')
if (hardanger) out.places.hardanger = { text: hardanger.teaser, chapter: chapter(hardanger) }
if (crossings) out.crossings = { text: crossings.teaser, chapter: chapter(crossings) }
if (next) out.moves = next.moves.map(({ from, to, words, unsure, people }) => ({ from, to, words, ...(unsure ? { unsure } : {}), people }))
const file = path.join(DATA, 'parts/views/places/words.json'), text = JSON.stringify(out)
if (/\/Users\/|Politis|\u2014/i.test(text)) throw new Error('Something in there shouldn’t be on the site')
await checkShips(JSON.parse(readFileSync(path.join(DATA, 'parts/views/places/atlas.json'), 'utf8')))
writeFileSync(file, text)
console.log(`${Object.keys(out.places).length} places, ${out.moves.length} moves, ${out.crossings ? 'the crossings' : 'no crossings yet'}`)
