// Takes the real family's stills of the Overview again, in one go: npm run stills
// It builds a small copy of the site with only what the map draws (the family, the map, the faces that may go online), photographs it at
// every kind of screen, and puts the pictures in site/stills/opening/overview in the data folder, where the family build looks for them.
// If the family file, the map or a face changes while it runs, it stops and the old ones stay. New ones have no hosting mark: somebody
// looks at them first, then adds an empty hosted-ok file beside them. One browser, closed at the end. It prints sizes and counts only.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { startServer } from '../../server/server.mjs'
import { DATA, REPO } from '../site/data-folder.mjs'
import { choices, firstFaces, listPictures, pack, picturesOf } from '../site/pack.mjs'
import { changed, stampNow, STILLS } from './stamp.mjs'
import { take } from './take.mjs'

/** Who has another round face in the small copy than on the site, by id. `site` is what the pack makes from the whole list, hosted or on
 * this Mac. Somebody whose only face stays on this Mac has none in the stills, which the map draws over when it's here. */
export async function otherFaces(copy, everyone, chosen) {
  const site = JSON.parse(readFileSync(path.join(copy, 'data/site.json'), 'utf8')), ids = everyone.map((p) => p.id), shown = new Map([...site.people, ...site.relatives].map((p) => [p.id, p.pictures.find((x) => x.face)?.id]))
  const [up, mac] = await Promise.all([true, false].map(async (hosted) => firstFaces((await picturesOf(everyone, chosen, hosted)).pictures, ids)))
  return ids.filter((id) => shown.get(id) !== up.get(id)?.id || (up.has(id) && up.get(id).face !== mac.get(id)?.face))
}

/** `launch` is for a run whose browser something else watches. */
export async function retake({ data = DATA, launch } = {}) {
  const at = (f) => path.join(data, f), maybe = (f, d) => (existsSync(at(f)) ? JSON.parse(readFileSync(at(f), 'utf8')) : d)
  const out = at(STILLS), next = `${out}.next`, copy = `${out}.site`, t = Date.now(), was = await stampNow(data, listPictures), chosen = choices(data), family = maybe('family/family.json'), content = maybe('site-content/site.json', { title: 'The Deweys' })
  const clear = () => { for (const d of [next, copy]) rmSync(d, { recursive: true, force: true }) }
  let server = null
  clear(); mkdirSync(path.dirname(out), { recursive: true, mode: 0o700 })
  try {
    await pack({ ...chosen, mapOnly: true, family, title: content.title, birthNameOnly: content.birthNameOnly, saidYes: maybe('site-content/words-allowed.json', []), parts: { flight: at('parts/flight') }, dist: path.join(REPO, 'dist'), out: copy })
    const other = await otherFaces(copy, [...family.people, ...(family.relatives ?? [])], chosen)
    if (other.length) throw new Error(`Stopped before any picture was taken, and the old stills are still there. These have another face here than on the site: ${other.join(', ')}`)
    const port = 4350 + (process.pid % 100); server = await startServer({ root: copy, port, stay: true })
    await take(`http://localhost:${port}/`, next, [], launch)
    const since = changed(was, await stampNow(data, listPictures))
    if (since.length) throw new Error(`Stopped, and the old stills are still there. This changed while they were being taken: ${since.join(' and ')}`)
    writeFileSync(path.join(next, 'stamp.json'), JSON.stringify(was))
    rmSync(out, { recursive: true, force: true }); renameSync(next, out)
    console.log(`Done in ${Math.round((Date.now() - t) / 1000)} s. Look at them, then add an empty hosted-ok file to ${STILLS}`)
  } finally { await server?.close?.(); clear() }
}

if (import.meta.main) { await retake(); process.exit() }
