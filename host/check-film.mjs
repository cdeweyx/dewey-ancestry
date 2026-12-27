// The Story as a film, in a copy that's about to go up: it says what our own film says and nothing more, and each picture in it has its own yes.
// The rules against cutting a picture are in the data folder, in site-content/picture-rules.json. check-views.mjs reads them there, and the build reads the same file.
// Why a picture of the film's own may go up is in the data folder too, in site-content/film-pictures.json. The film can't give its own pictures permission.
const SHIPS = ['alt', 'w', 'h', 'sizes', 'id', 'ways', 'eyes'], same = (a, b) => JSON.stringify(a) === JSON.stringify(b), str = (v) => (typeof v === 'string' ? v.trim() : '')
/** A picture's line in film-pictures.json: its own, or the one for everything we made, which names each exact file. */
export function lineFor(list, k) {
  const { files, ...made } = list?.made ?? {}, own = (o) => (o && Object.hasOwn(o, k) ? o[k] : undefined)
  return own(list?.pictures) ?? (own(files) ? { ...made, sha256: own(files) } : undefined)
}
/** Why one of the film's own pictures may not go up, or null when it may. `said` is its line in film-pictures.json, for one exact file: it follows a picture in the finds list, or people's photos in the family file, or has its own rights. */
export function notCleared(said, { sum, goes, person }) {
  if (!said) return 'nothing outside the film says it may go up'
  if (!sum || said.sha256 !== sum) return "it isn't the file somebody said yes to"
  const ways = ['find', 'people', 'rights'].filter((k) => k in said)
  if (ways.length !== 1) return "its line has to give one reason, and it doesn't"
  if (said.find) return goes(said.find) === true ? null : `${said.find} isn't marked to go up`
  if (said.people) return said.people.length && said.people.every((id) => person(id) === true) ? null : "the photos it follows in the family file aren't all marked to go up"
  return str(said.rights) && said.where === 'hosted too' && !('hosting' in said) ? null : "its own line doesn't say it may go up"
}
/** What a shot does to a picture that may only be shown whole: cut, trimmed, not shown whole, or moved in on, pointed to or marked in one of its lines. */
function bent(k, o, shots) {
  const said = [...(o.crop ? ['is cut'] : []), ...(o.trim ? ['is trimmed'] : [])]
  for (const s of shots ?? []) if (s.pic === k) { if (!s.whole) said.push(`isn't shown whole in “${s.at}”`); for (const [w, how] of [['look', 'moved in on'], ['near', 'moved in on for a phone'], ['mark', 'marked']]) if ((s.says ?? []).some((x) => x[w])) said.push(`is ${how} in “${s.at}”`) }
  return said
}
/** What's wrong with the film in a copy. `ours` is film.json from the data folder. `goes` says whether a picture in the finds list may go up, `whole` whether it has a rule against cutting it, `has` whether a file is in the copy, and `cleared` why one of the film's own pictures may not go up (null when it may). */
export function filmApart(film, ours, { goes, whole, has, cleared }) {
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
    const no = o.find ? null : cleared(k); if (no) wrong.push(`${at} can't go up: ${no}`)
    if (o.find && whole(o.find)) for (const x of bent(k, o, ours.shots)) wrong.push(`${at} ${x}, and ${o.find} may only be shown whole`)
    if (!p.sizes?.length) wrong.push(`${at} has no file`); for (const z of p.sizes ?? []) if (!has(z.src)) wrong.push(`${at} isn't in the copy (${z.src})`)
  }
  return wrong
}
