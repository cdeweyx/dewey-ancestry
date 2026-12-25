// Notes to ourselves have no place on a page. This reads every word a visitor could see and says which of them are about how the site is made.
const NOTES = [
  ['a person’s number', /\b(?:p\d{1,4}|living-\d+)\b/],
  ['a field', /\b[a-z]+(?:_[a-z]+)+\b|["“”'][a-z_]+["“”']\s*:|:\s*(?:true|false|null)\b|\bundefined\b|\bNaN\b|\[object /],
  ['a file', /\b[\w-]+\.(?:json|mjs|cjs|tsx?|jsx?|css|md|py|sh|webp|jpe?g|png|tiff?|bin)\b|\b(?:ready|parts|finds|stories|site-content)\/\w/],
  ['a mark for the build', /\bthis Mac only\b|\bhosted too\b|\ballow-?list|\bheld-back\b|\bhosted (?:copy|build|version)\b/i],
  ['a note about our own work', /\b(?:TODO|FIXME|TBD|XXX)\b|\b(?:for|in) the (?:Summary|Timeline|Artifacts|Places) only\b|\bArtifacts wall\b|\bresearch lane\b|\b(?:picture|plan|story|hosting) chat\b|\b(?:the )?finds (?:file|list)\b|\bthe packer\b|\bPR \d+\b/i],
]
/** These hold addresses, ids and marks, and nobody reads them. */
const UNSEEN = /^(?:id|ids|src|srcset|url|find|from|file|folder|where|kind|parts|flight|landing|rest|sizes|go|to|level|own|close|made|title_id|slug|key)$/
/** Every string in a file that could show on a page, with where it is. A link in the words keeps its words and loses its address. */
export function* words(x, at = '') {
  if (typeof x === 'string') yield [at, x.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')]
  else if (Array.isArray(x)) for (const [i, v] of x.entries()) yield* words(v, `${at}/${v?.id ?? i}`)
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!UNSEEN.test(k)) yield* words(v, `${at}/${k}`)
}
/** What's in these words that's a note to ourselves, or null. */
export function noteIn(text) {
  if (!/\s/.test(text)) return null // one word alone is an id, a date or a name
  for (const [what, by] of NOTES) { const m = by.exec(text); if (m) return `${what}, "${m[0]}"` }
  return null
}
/** Each place a note got through, in words. */
export const notesIn = (x, name) => [...words(x)].flatMap(([at, text]) => { const n = noteIn(text); return n ? [`A note to ourselves would show on a page. ${name}${at} has ${n}: ${text.slice(0, 140)}`] : [] })
