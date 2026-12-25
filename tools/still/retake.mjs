// Takes the real family's stills of the Overview again, in one go: npm run stills
// It builds a small copy of the site with only what the map draws (the family, the map, the faces that may go online), photographs it at
// every kind of screen, and puts the pictures in site/stills/opening/overview in the data folder, where the family build looks for them.
// If the family file, the map or a face changes while it runs, it stops and the old ones stay. New ones have no hosting mark: somebody
// looks at them first, then adds an empty hosted-ok file beside them. One browser, closed at the end. It prints sizes and counts only.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { startServer } from '../../server/server.mjs'
import { DATA, REPO } from '../site/data-folder.mjs'
import { listPictures, pack } from '../site/pack.mjs'
import { changed, stampNow, STILLS } from './stamp.mjs'
import { take } from './take.mjs'

/** The family with one picture for each person who has a face, and only one that may go online. */
export function facesOnly(family, finds) {
  const up = (x) => x?.where === 'hosted too' && !('hosting' in x), one = ({ pages, photo, ...p }) => (up(photo) && photo.file ? { ...p, photo: { ...photo, full: undefined, more: undefined, together: undefined } } : p)
  return { family: { ...family, people: family.people.map(one), relatives: (family.relatives ?? []).map(one) }, finds: finds && { ...finds, sections: [], items: finds.items.filter((x) => x.face && up(x)) } }
}

/** `launch` is for a run whose browser something else watches. */
export async function retake({ data = DATA, launch } = {}) {
  const at = (f) => path.join(data, f), maybe = (f, d) => (existsSync(at(f)) ? JSON.parse(readFileSync(at(f), 'utf8')) : d)
  const out = at(STILLS), next = `${out}.next`, copy = `${out}.site`, t = Date.now(), was = await stampNow(data, listPictures), off = maybe('site-content/keep-off.json', {}), content = maybe('site-content/site.json', { title: 'The Deweys' })
  const clear = () => { for (const d of [next, copy]) rmSync(d, { recursive: true, force: true }) }
  let server = null
  clear(); mkdirSync(path.dirname(out), { recursive: true, mode: 0o700 })
  try {
    await pack({ ...facesOnly(maybe('family/family.json'), maybe('finds/finds.json', null)), title: content.title, birthNameOnly: content.birthNameOnly, saidYes: maybe('site-content/words-allowed.json', []), dirs: { photos: at('family'), finds: at('finds') }, parts: { flight: at('parts/flight') }, dist: path.join(REPO, 'dist'), out: copy, crops: maybe('site-content/faces.json', {}), off: [...(off.pulled ?? []), ...(off.waiting ?? [])] })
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
