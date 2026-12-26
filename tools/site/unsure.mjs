// `unsure` is one sentence on why we aren't sure of something, for the "?" beside it. It's the only thing on the site that says how sure we are, and few things have it.
// The research's own labels ("Probably", "Family story") stay in the data folder. This has the one list of where an `unsure` can go, and what stops the build.
const LABELS = new Set(['On record', 'Probably', 'Family story', "We don't know", 'In the family tree', 'From the time'])
const str = (v) => (typeof v === 'string' ? v.trim() : '')

/** Every place that can have one, by the file it's in. The site shows the "?" at each of these and nowhere else. */
export const CAN = {
  family: ['person.born', 'person.died', 'person.parents[]', 'person.places[]', 'person.story', 'person.lines[]', 'person.photo', 'person.photo.more[]', 'person.pages[]'],
  finds: ['items[]', 'sections[]', 'sections[].census'],
  chapters: ['chapter.paragraphs[]'],
  story: ['steps[]'],
  moments: ['moments[]'],
  words: ['places.*', 'places.*.chapter.paragraphs[]', 'moves[]', 'crossings', 'crossings.chapter.paragraphs[]'],
  atlas: ['voyages[]', 'ships[]'],
  landing: ['town.words.land[]', 'town.words.landOlder[]', 'town.words.card[]'],
}
/** The note on something, ready to go beside its other fields. */
export const note = (x) => (str(x?.unsure) ? { unsure: str(x.unsure) } : {})
/** Everybody in the family file who's alive. Somebody the file doesn't say about counts as alive. */
export const livingIn = (family) => new Set([...(family.people ?? []), ...(family.relatives ?? [])].filter((p) => p.living !== false).map((p) => p.id))

/** Who something is about: the people it lists, in it or in what's in it. */
function whoIn(x, all = new Set()) {
  if (Array.isArray(x)) x.forEach((v) => whoIn(v, all))
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (['people', 'person', 'id'].includes(k)) for (const id of [v].flat()) { if (typeof id === 'string') all.add(id) } whoIn(v, all) }
  return all
}
/** What's wrong with the notes in these files, as lines for the build to stop with. `files` goes by the names in `CAN`. */
export function unsureWrong(files, living = new Set()) {
  const wrong = []
  const look = (x, at, can, where, owner) => {
    if (Array.isArray(x)) return x.forEach((v, i) => look(v, `${at}[]`, can, `${where}[${v?.id ?? i}]`, owner))
    if (!x || typeof x !== 'object') return
    if ('doubt' in x) wrong.push(`${where} has a "doubt". It's called "unsure" now`)
    if ('unsure' in x) {
      const s = str(x.unsure)
      if (!can.includes(at) && !can.includes(at.replace(/^places\.[^.]+/, 'places.*'))) wrong.push(`${where} has an "unsure" where the site can't show it`)
      else if (!s) wrong.push(`${where} has an "unsure" with nothing in it`)
      else if (/[\u2014\u2015]/.test(s)) wrong.push(`${where} has an em dash in its "unsure"`)
      else if (!/[.!?]["”’)]?$/.test(s)) wrong.push(`${where} has an "unsure" that isn't a whole sentence`)
      const alive = [...new Set([owner, ...whoIn(x)])].filter((id) => living.has(id))
      if (alive.length) wrong.push(`${where} has an "unsure", and it's about somebody living (${alive.join(', ')})`)
    }
    for (const [k, v] of Object.entries(x)) look(v, at ? `${at}.${k}` : k, can, `${where}.${k}`, owner)
  }
  for (const [name, x] of Object.entries(files)) {
    if (!x || !Object.hasOwn(CAN, name)) continue
    if (name === 'family') for (const p of [...(x.people ?? []), ...(x.relatives ?? [])]) look(p, 'person', CAN.family, `${p.id}`, p.id)
    else if (name === 'landing') for (const [id, t] of Object.entries(x)) look(t, 'town', CAN.landing, `the town for ${id}`, id)
    else if (name === 'chapters') for (const c of x) look(c, 'chapter', CAN.chapters, `the chapter ${c.slug}`, null)
    else look(x, '', CAN[name], name, null)
  }
  return wrong
}

/** A view's own file without the research's labels, or the very same one when it has none. */
export function unlabeled(x) {
  if (Array.isArray(x)) { const all = x.map(unlabeled); return all.some((v, i) => v !== x[i]) ? all : x }
  if (!x || typeof x !== 'object') return x
  const had = Object.entries(x), all = had.filter(([k, v]) => !(k === 'label' && (v === null || (typeof v === 'string' && LABELS.has(v.replace('\u2019', "'")))))).map(([k, v]) => [k, unlabeled(v)])
  return all.length !== had.length || all.some(([k, v]) => v !== x[k]) ? Object.fromEntries(all) : x
}
