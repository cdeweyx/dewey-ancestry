// The Summary's story, "How We Got Here", one step to a screen. It starts with the places the family comes from. Then three names start far apart, and each marriage and child brings them closer.
// It's made fresh for each copy of the site. Every picture in it has to be in that copy already, so one that stays on this Mac stops the hosted copy.
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const LABELS = ['On record', 'Probably', 'Family story', "We don't know"], KINDS = ['places', 'names', 'quote', 'plain', 'faces', 'name and face', 'photo']
/** How a step's own words say its label, for the three that aren't sure. */
const SAYS = { Probably: /\bprobabl[ey]\b/i, 'Family story': /\bfamily (stor(y|ies)|says|said|tells|told)\b/i, "We don't know": /\bdon['\u2019]t know\b/i }
const LINE = [480, 860, 1290], COUNT = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const str = (v) => (typeof v === 'string' ? v.trim() : ''), list = (v) => (Array.isArray(v) ? v : [])
/** Words as they read, without the marks around a linked name. */
export const plain = (t) => str(t).replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')

const L = '\\p{L}\\p{M}'
const safe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Links the people a screen lists, the first time its words name them. A first name two of them share is left alone. */
export function linkNames(words, ids, people, tell = () => {}) {
  let out = str(words)
  const who = [...new Set(ids ?? [])].map((id) => people.get(id)).filter((p) => p && (p.id === 'you' ? p.ownName : p.name.known))
  const first = (p) => (p.id === 'you' ? p.ownName.split(' ')[0] : p.name.first.split(' ')[0])
  for (const p of who) {
    if (out.includes(`](${p.id})`)) continue
    const shared = who.some((q) => q !== p && first(q) === first(p))
    const names = [...new Set([p.id !== 'you' || p.name.full.startsWith(`${first(p)} `) ? p.name.full : '', p.id === 'you' ? p.ownName : p.name.short, shared ? '' : first(p)])].filter((n) => n.length > 1)
    const parts = out.split(/(\[[^\]]+\]\([^)\s]+\))/)
    const hit = names.some((n) => parts.some((t, i) => {
      if (t.startsWith('[')) return false
      // A first name takes a last name with it, since a married name isn't always the one in the file.
      const m = new RegExp(`(?<![${L}])${safe(n)}(?:(?<=${safe(first(p))}) \\p{Lu}[${L}]+)?(?![${L}])`, 'u').exec(t)
      if (!m) return false
      parts[i] = `${t.slice(0, m.index)}[${m[0]}](${p.id})${t.slice(m.index + m[0].length)}`
      return true
    }))
    if (hit) out = parts.join('')
    else if (shared) tell(p.id)
  }
  return out
}

/** The small line under a step: the source, and what we aren't sure of in a sentence of its own. */
const noteOf = (source, doubt) => [doubt && source && !/[.!?]$/.test(source) ? `${source}.` : source, doubt].filter(Boolean).join(' ')

const inside = (r) => Array.isArray(r) && r.length === 4 && r.every((n) => typeof n === 'number') && r[0] >= 0 && r[1] >= 0 && r[2] > 0 && r[3] > 0 && r[0] + r[2] <= 1.001 && r[1] + r[3] <= 1.001

/**
 * `ready` is the pictures already in this copy of the site, so in the hosted copy nothing held back is in it. `from` says which file each came from,
 * and `write` puts a cut in the site's own picture folder, where the last check looks at every file. `looks` has the lines of a record a step shows.
 */
export async function packSteps({ story, looks = {}, ready, from, write, people, hosted = false, out, warn = console.warn }) {
  const byId = new Map(people.map((p) => [p.id, p])), pics = new Map(ready.map((x) => [x.id, x]))
  const words = (t, where) => {
    const v = str(t)
    if (/[\u2014\u2015]/.test(v)) throw new Error(`${where} has an em dash`)
    if (/politis/i.test(v)) throw new Error(`${where} has a name we don't use`)
    if (/\b\d{3}-\d{2}-\d{4}\b/.test(v)) throw new Error(`${where} has something like a Social Security number`)
    return v
  }
  const picture = (id, where) => { const x = pics.get(id); if (!x) throw new Error(hosted ? `${where} names a picture that isn't going online (it isn't in this copy)` : `${where} names a picture that isn't in the finds list (${id})`); return x }
  const color = async (id) => [...(await sharp(readFileSync(from(id))).rotate().flatten({ background: '#fff' }).resize(1, 1, { fit: 'fill' }).removeAlpha().raw().toBuffer())].slice(0, 3)
  /** Whoever in a step goes by a first name. Two of them, or nobody, and the name opens no page. */
  const called = (name, ids) => { const all = ids.map((id) => byId.get(id)).filter((p) => p && (p.id === 'you' ? p.ownName : p.name?.known ? p.name.first : '')?.split(' ')[0] === name); return all.length === 1 ? all[0].id : null }

  if (!list(story.steps).length) throw new Error('The Summary has no steps')
  const three = list(story.names), first = story.steps.find((s) => s.places) ?? story.steps[0], names = three.map((name) => { const id = called(name, list(first.people)); if (!id) throw new Error(`We can't tell who ${name} is from the people in the step they start in`); return { name, id } })
  const steps = [], had = new Set(); let old = 0
  // A step's own word in the address, so a link still opens it when steps are added in front. It can be given as `at`.
  const wordOf = (s) => {
    const big = list(s.big), years = list(s.years).some(Boolean), faces = list(s.faces).map((x) => str(x.name)), all = { places: years || big.length < 3 ? [big[0], big.at(-1)] : [`${COUNT[big.length] ?? 'some'} places`], names: big, faces, quote: faces, 'name and face': [...big, ...faces], plain: big.every((t) => /^\p{L}+$/u.test(t)) ? big : [`${COUNT[big.length] ?? 'some'} people`], photo: ['together'] }[s.kind] ?? big
    const slug = (str(s.at) || (all.length > 1 ? `${all.slice(0, -1).join(' ')} and ${all.at(-1)}` : all[0] ?? '')).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\d]+/gu, '-').replace(/^-|-$/g, '') || 'step'
    let at = /^\d+$/.test(slug) ? `step-${slug}` : slug; for (let n = 2; had.has(at); n++) at = `${slug}-${n}`
    had.add(at); return at
  }
  for (const [i, s] of story.steps.entries()) {
    const where = `Step ${i + 1}`, ids = list(s.people)
    if (!KINDS.includes(s.kind)) throw new Error(`${where} is a kind of step we don't have (${s.kind})`)
    for (const id of [...ids, ...list(s.faces).map((x) => x.person)]) if (!byId.has(id)) throw new Error(`${where} lists somebody who isn't in the family file (${id})`)
    const label = str(s.label).replace('\u2019', "'"); if (label && !LABELS.includes(label)) throw new Error(`${where}: "${label}" isn't one of the four labels`)
    // No label is printed, since "Probably" in front of a source reads as if the paper were in doubt. So a step we aren't sure of has to say so in its words, or in `doubt`, a sentence after the source.
    const says = SAYS[label], doubt = words(s.doubt, where)
    if (doubt && !says) throw new Error(`${where} has a doubt, and its label doesn't`)
    if (says && !says.test([s.print_bold === false ? '' : str(s.bold), str(s.words), doubt].join(' '))) throw new Error(`${where} is "${label}", and nothing on it says so`)
    // Where a family was, and when. The places are in the order they were lived in, and each step says which of the names its places lead to.
    if (s.kind === 'places' && (list(s.years).length !== list(s.big).length || !list(s.big).length)) throw new Error(`${where} needs a year, or null, for each of its places`)
    const leads = s.kind === 'places' ? list(s.leads_to).map((n) => { const at = three.indexOf(n); if (at < 0) throw new Error(`${where} leads to ${n}, who isn't one of the ${three.length} names`); return at }) : null
    const together = s.together ? s.together.map((g) => g.map((n) => { const at = three.indexOf(n); if (at < 0) throw new Error(`${where} has ${n} together with somebody, who isn't one of the ${three.length} names`); return at })) : null
    if (together && together.flat().sort().join() !== three.map((_, n) => n).join()) throw new Error(`${where} doesn't say where each of the names is`)
    const faces = []
    for (const x of list(s.faces)) { const pic = picture(x.find, where); if (!pic.face) throw new Error(`${where}: the picture ${x.find} has no round face in this copy`); faces.push({ id: pic.id, person: x.person, name: words(x.name, where), ...(str(x.words) ? { words: words(x.words, where) } : {}), sizes: pic.face }) }
    let photo = null
    if (s.photo) { const x = picture(s.photo.find, where); photo = { id: x.id, alt: words(x.alt || x.title, where), caption: words(s.photo.caption, where), own: await color(x.id), w: x.width, h: x.height, sizes: x.sizes } } else if (s.kind === 'photo') throw new Error(`${where} has no photo`)
    // The lines of a record are picked by eye on one file. When that file is replaced they could be the wrong lines, so the build stops.
    const at = wordOf(s), number = s.kind === 'places' ? null : ++old, look = looks[at] ?? looks[number], lines = []
    // Its key could name another step once steps are added, so it has to be the record this step is about.
    if (look && str(s.record) && look.find !== s.record) throw new Error(`${where} is about ${s.record}, and the lines picked for it are from ${look.find}`)
    if (look) {
      const x = picture(look.find, where), file = readFileSync(from(x.id)), mark = createHash('sha256').update(file).digest('hex').slice(0, 12)
      if (x.whole) throw new Error(`${x.id} may only be shown whole`)
      if (look.of && look.of !== mark) throw new Error(`The picture for ${where} has changed since its lines were picked. Look again (it's ${mark} now)`)
      const { data, info } = await sharp(file).rotate().toBuffer({ resolveWithObject: true })
      for (const { at, alt } of look.lines) {
        if (!inside(at)) throw new Error(`A line for ${where} isn't inside the picture`)
        const [left, top, width, height] = [at[0] * info.width, at[1] * info.height, at[2] * info.width, at[3] * info.height].map(Math.round), c = await write(await sharp(data).extract({ left, top, width: Math.min(width, info.width - left), height: Math.min(height, info.height - top) }).png().toBuffer(), LINE)
        lines.push({ id: x.id, alt: words(alt, where), w: c.width, h: c.height, sizes: c.sizes })
      }
    }
    // A name that's already large on the screen, or under its own face, opens that page. The words link the others.
    const big = list(s.big).map((t, k) => ({ text: words(t, where), ...(leads && str(s.years[k]) ? { year: words(s.years[k], where) } : {}), id: ['names', 'name and face'].includes(s.kind) ? called(t, ids) : null }))
    const has = new Set([...big.map((x) => x.id), ...faces.map((x) => x.person), ...(together && s.kind !== 'names' && s.kind !== 'quote' && s.kind !== 'name and face' ? names.map((x) => x.id) : [])]), others = ids.filter((id) => !has.has(id))
    steps.push({
      kind: s.kind, big, ...(leads ? { leads } : {}), ...(faces.length ? { faces } : {}), ...(photo ? { photo } : {}), ...(lines.length ? { lines } : {}), ...(s.places ? { places: three.map((n) => words(s.places[n], where)) } : {}),
      bold: words(s.bold, where), ...(s.print_bold === false ? { quiet: true } : {}), words: linkNames(words(s.words, where), others, byId, (id) => warn(`${where}: two people share a first name, so nobody is linked (${id})`)),
      note: noteOf(words(s.source, where), doubt), together, people: ids, at, ...(number ? { old: number } : {}),
    })
  }
  const text = JSON.stringify({ format: 2, title: words(story.title, 'The title'), names, steps })
  // The folder's name comes from what's in it, so the same name always means the same words and the same cuts.
  const folder = `parts/view_summary-${createHash('sha256').update(text).digest('hex').slice(0, 10)}`
  mkdirSync(path.join(out, folder), { recursive: true })
  writeFileSync(path.join(out, folder, 'story.json'), text)
  if (hosted) writeFileSync(path.join(out, folder, 'hosted-ok'), '')
  return `${folder}/`
}
