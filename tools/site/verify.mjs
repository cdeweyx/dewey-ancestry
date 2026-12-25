// The last check before a build replaces the old one. Any finding stops the build.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const files = (dir) => readdirSync(dir).flatMap((n) => { const f = path.join(dir, n); return statSync(f).isDirectory() ? files(f) : [f] })
const TEXT = /\.(js|json|html|css|svg|txt|md)$/
const wordsOf = (s) => s.toLowerCase().normalize('NFC').match(/\p{L}{1,30}/gu) ?? []
/** A name as a fingerprint, so the list of people to look for never holds a name we've been told to take down. */
export const fingerprint = (name) => createHash('sha256').update(`dewey-trace:${wordsOf(name).join(' ')}`).digest('hex').slice(0, 24)

/** A name and every run of words inside it, since somebody still here can share a first and a middle name with somebody who's gone. */
const runs = (name) => { const w = wordsOf(name); return w.flatMap((_, i) => w.slice(i + 1).map((_, n) => w.slice(i, i + n + 2).join(' '))) }

/** Every run of two to six words in a text that matches one of the fingerprints. */
export function traces(text, prints) {
  if (!prints.size) return []
  const w = wordsOf(text)
  const tried = new Set()
  const found = new Set()
  for (let i = 0; i < w.length; i++) for (let n = 2; n <= 6 && i + n <= w.length; n++) {
    const run = w.slice(i, i + n).join(' ')
    if (run.length < 6 || tried.has(run)) continue
    tried.add(run)
    const id = prints.get(fingerprint(run))
    if (id) found.add(id)
  }
  return [...found]
}

/** The cuts the Summary's story shows. */
const storyCuts = (dir, site) => {
  const f = site.views?.summary && path.join(dir, site.views.summary, 'story.json')
  if (!f || !existsSync(f)) return []
  const s = JSON.parse(readFileSync(f, 'utf8'))
  return [s.cover, ...s.chapters.flatMap((c) => c.screens.map((x) => x.pic))].flatMap((p) => (p ? [...p.wide.sizes, ...p.phone.sizes] : [])).map((x) => path.basename(x.src))
}

/** `known` is everybody an earlier build showed, as id to fingerprints, so somebody who's been taken out can't leave a trace behind. */
export function verify(dir, { everyone, macOnly = [], heldPrints = [], never = [], openingOk = true, known = {} }) {
  const wrong = []
  const all = files(dir)
  const site = JSON.parse(readFileSync(path.join(dir, 'data/site.json'), 'utf8'))

  // Names that mustn't be anywhere: anybody an earlier build showed who's been taken out of the family file, or lost their name there.
  const now = new Map(everyone.map((p) => [p.id, p]))
  const may = (p) => !!p?.name
  const shown = new Set(everyone.filter((p) => p.id !== 'you' && may(p)).flatMap((p) => [p.name.full, p.name.short].filter(Boolean).flatMap(runs).map(fingerprint)))
  const gone = new Map()
  for (const [id, prints] of Object.entries(known)) if (!may(now.get(id))) for (const f of prints) gone.set(f, id)
  for (const f of shown) gone.delete(f)
  for (const f of all) {
    const rel = path.relative(dir, f)
    const body = TEXT.test(f) ? readFileSync(f, 'utf8') : ''
    for (const id of traces(`${rel.replace(/[-_/.]/g, ' ')} . ${body.replace(/[A-Za-z0-9+/=]{200,}/g, ' ')}`, gone)) wrong.push(`A trace of somebody who was taken out of the family file (${id}) is in ${rel}`)
    if (/\b(?:src|href)=["']https?:/.test(body)) wrong.push(`${rel} loads something from outside`)
  }
  for (const f of all) if (/\/img\//.test(f) && !/^[a-f0-9]{16}-\d+\.webp$/.test(path.basename(f))) wrong.push(`A picture's file name says something: ${path.basename(f)}`)

  // Pictures nothing points to
  const used = new Set([...site.people, ...site.relatives].flatMap((p) => [...p.pictures, ...(p.sections ?? []).flatMap((x) => [...x.named.flatMap((n) => n.scan ?? []), ...(x.census?.pages ?? [])])].flatMap((x) => [...x.sizes, ...(x.face ?? []), ...(x.line?.square ?? []), ...(x.line?.wide ?? [])].map((s) => path.basename(s.src))))
    .concat(Object.values(site.opening ?? {}).map((s) => path.basename(s)), storyCuts(dir, site)))
  for (const f of all) if (/\/img\//.test(f) && !used.has(path.basename(f))) wrong.push(`A picture nobody uses is in the site: ${path.basename(f)}`)

  if (site.hosted) for (const src of macOnly) {
    const h = createHash('sha256').update(readFileSync(src)).digest('hex').slice(0, 16)
    if (all.some((f) => path.basename(f).startsWith(h))) wrong.push(`A picture marked this Mac only is in the hosted build (${h})`)
  }
  // The uncovered original of a picture that's shown covered, or the whole page behind a cut-down one: not here under any name.
  if (never.length) {
    const sums = new Set(never.map((f) => createHash('sha256').update(readFileSync(f)).digest('hex'))), short = new Set([...sums].map((h) => h.slice(0, 16)))
    for (const f of all) if (short.has(path.basename(f).slice(0, 16)) || (/\.(jpe?g|png|webp|avif|tiff?|pdf)$/i.test(f) && sums.has(createHash('sha256').update(readFileSync(f)).digest('hex')))) wrong.push(`An original that must never be shown is in the site: ${path.relative(dir, f)}`)
  }
  const parts = existsSync(path.join(dir, 'parts')) ? readdirSync(path.join(dir, 'parts')) : []
  if (site.hosted) {
    for (const n of parts) if (!existsSync(path.join(dir, 'parts', n, 'hosted-ok'))) wrong.push(`${n.replace(/-[a-f0-9]+$/, '')} isn't marked for hosting`)
    if (site.opening && !openingOk) wrong.push('The opening still has a picture in it that stays on this Mac')
    // The small prints are cut from the finds, so a held-back find can get in as its own print.
    const sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex'), held = new Set(heldPrints.map(sum))
    for (const f of all) if (/parts\/records/.test(f) && held.has(sum(f))) wrong.push(`A print of a picture that stays on this Mac is in the hosted build: ${path.basename(f)}`)
  }
  return [...new Set(wrong)]
}
