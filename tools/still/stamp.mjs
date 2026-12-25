// What the stills of the Overview were taken from: the family file, the map's own files, and every face with the way it's cut. The
// retake writes this beside them, and the family build works it out again, so a still from before any of them changed never ships.
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

/** Where the retake puts them in the data folder, and where the build takes them from. */
export const STILLS = 'site/stills/opening/overview'
export const SAYS = { family: 'the family file', map: 'the map’s files', faces: 'the faces' }
const sha = (...x) => { const h = createHash('sha256'); for (const y of x) h.update(y).update('\0'); return h.digest('hex').slice(0, 16) }

/** `faces` is each one's id and file, and `crops` how it's cut. The mark for hosting is no part of the map. */
export function stampOf({ family, map, faces, crops = {} }) {
  const files = readdirSync(map, { recursive: true }).map(String).filter((n) => path.basename(n) !== 'hosted-ok' && !path.basename(n).startsWith('.') && statSync(path.join(map, n)).isFile()).sort()
  return { family: sha(readFileSync(family)), map: sha(...files.flatMap((n) => [n, readFileSync(path.join(map, n))])), faces: sha(JSON.stringify(crops), ...faces.map((x) => [x.id, existsSync(x.face) ? sha(readFileSync(x.face)) : 'gone'].join(':')).sort()) }
}
/** What's different between two of them, in words. Nothing at all when they match. */
export const changed = (was, now) => Object.keys(SAYS).filter((k) => was?.[k] !== now[k]).map((k) => SAYS[k])
/** The real family's, as its files are at this moment. `listPictures` is the pack's own, so the faces are the ones a build shows. */
export async function stampNow(data, listPictures) {
  const at = (f) => path.join(data, f), maybe = (f, d) => (existsSync(at(f)) ? JSON.parse(readFileSync(at(f), 'utf8')) : d), family = maybe('family/family.json'), off = maybe('site-content/keep-off.json', {})
  const all = await listPictures([...family.people, ...(family.relatives ?? [])], maybe('finds/finds.json', null), { photos: at('family'), finds: at('finds') }, [...(off.pulled ?? []), ...(off.waiting ?? [])])
  return stampOf({ family: at('family/family.json'), map: at('parts/flight'), faces: all.filter((x) => x.face), crops: maybe('site-content/faces.json', {}) })
}
