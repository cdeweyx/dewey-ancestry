// The Story as a film, in a copy that's about to go up: it says what our own film says and nothing more, and each picture in it has its own yes.
// The rules against cutting a picture are in the data folder, in site-content/picture-rules.json. check-views.mjs reads them there, and the build reads the same file.
const SHIPS = ['alt', 'w', 'h', 'sizes', 'id', 'ways', 'eyes'], same = (a, b) => JSON.stringify(a) === JSON.stringify(b), str = (v) => (typeof v === 'string' ? v.trim() : '')
/** What's wrong with the film in a copy. `ours` is film.json from the data folder. `goes` says whether a picture in the finds list may go up, `whole` whether it has a rule against cutting it, and `has` whether a file is in the copy. */
export function filmApart(film, ours, { goes, whole, has }) {
  if (!ours) return ['The copy has a film, and there’s none in stories/finished/film to compare it with']
  const wrong = []
  for (const k of Object.keys(film)) if (!['format', 'title', 'pics', 'lines', 'shots'].includes(k)) wrong.push(`The film has "${k}", and I don't know what that is`)
  for (const [what, a, b] of [['title', film.title, ours.title], ['lines on the map', film.lines ?? [], ours.lines ?? []]]) if (!same(a, b)) wrong.push(`The film's ${what} isn't the same as ours`)
  if (film.shots?.length !== ours.shots?.length) wrong.push(`The film has ${film.shots?.length ?? 0} shots and ours has ${ours.shots?.length ?? 0}`)
  for (const [i, s] of (film.shots ?? []).entries()) if (!same(s, ours.shots?.[i])) wrong.push(`Shot ${i + 1} of the film isn't the same as ours`)
  for (const k of new Set([...Object.keys(film.pics ?? {}), ...Object.keys(ours.pics ?? {})])) {
    const p = film.pics?.[k], o = ours.pics?.[k], at = `The film's picture ${k}`
    if (!p || !o) { wrong.push(p ? `${at} isn't in ours` : `${at} is missing from the copy`); continue }
    for (const x of Object.keys(p)) if (!SHIPS.includes(x)) wrong.push(`${at} has "${x}", which stays home`)
    if (str(p.alt) !== str(o.alt) || !same(p.ways, o.ways) || !same(p.eyes, o.eyes)) wrong.push(`${at} says something ours doesn't`)
    if (p.id !== (o.find && o.opens ? o.find : undefined)) wrong.push(`${at} opens a record ours doesn't`)
    if (o.find ? goes(o.find) !== true : !str(o.online)) wrong.push(o.find ? `${at} is ${o.find}, and that isn't marked to go up` : `${at} has nothing that says why it may go up`)
    if (o.find && o.crop && whole(o.find)) wrong.push(`${at} is cut, and ${o.find} may only be shown whole`)
    if (!p.sizes?.length) wrong.push(`${at} has no file`); for (const z of p.sizes ?? []) if (!has(z.src)) wrong.push(`${at} isn't in the copy (${z.src})`)
  }
  return wrong
}
