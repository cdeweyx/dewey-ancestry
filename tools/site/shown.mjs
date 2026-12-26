// Notes to ourselves have no place on a page. This reads the words a visitor could see, and the build stops when any of them are about
// how the site is made. The Writer picked the patterns. Words in quotation marks belong to a record, so they come out first.
const NOTES = [
  ['a person’s number', /\b(p\d{1,4}|living-\d+|tree-\d+)\b/],
  ['an address', /https?:\/\/|www\.|\b[\w-]+\.(org|com|net|gov|edu|no)\b|\/Users\/|~\//],
  ['a file or code', /\.(json|jpe?g|png|webp|md|m?js|py|html?)\b|"\w+": |\b(null|undefined|NaN)\b|\[object/, 'quotes too'],
  ['an order to the builder', /\b([Dd]on['’]t|[Dd]o not|[Nn]ever) (crop|circle|point|show|use|add|publish)\b|\bshow (it|this) (no wider|small|whole|only)|\bno wider than\b|\bfor the \w+ only\b/i],
  ['a word from the project', /\b(lanes?|hosted|hosting|allow-?list|to-?do|TODO|TBD|FIXME|placeholder|lorem|rewrites?|dedupe|metadata|JSON|[Aa]rtifacts wall|critic|subagent|Claude|Conductor|the (plan|other) chat|other researcher)\b/],
  ['our files', /\b(family|data|finds|saved|our) (file|page|copy)\b|\bpicture we hold\b|\bscans? opened\b|\bmachine-read\b/],
  ['how we worked', /\b(this exact (picture|slide|face|frame)|who confirmed this|[Ww]e['’]ve (added|fixed|changed|moved)|we (added|fixed|cropped)|search (excerpts|summary)|Matched to|is kept)\b|\bcropped to\b/],
  ['a label used as a plain word', /\b(is|are) (Probably|On record|Family story)(?! because)\b/],
  // Where a page says how it knows something, the research's labels don't belong in any form. "We don't know." on its own is the whole answer, and stays.
  ['a label from the research', /\b(probably|on record|family story)\b|\bwe don['’]t know\b(?!(?<=^we don['’]t know)\.?$)/i, null, /^(source|says|record|why)$/],
  ['an empty holder', /\bNot held\b|\bnot opened\b/],
  ['“you”', /\b([Yy]ou|[Yy]our|[Yy]ours)\b/],
]
/** These hold addresses, ids and marks, and nobody reads them. */
const UNSEEN = /^(?:id|ids|src|srcset|url|find|from|file|folder|where|kind|parts|flight|landing|rest|sizes|go|to|level|own|close|made|slug|key)$/
const unlinked = (t) => t.replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
/** Without what's inside a quotation. Both ends have to be real: a mark that's left open, or an inch mark, takes nothing out with it. */
const unquoted = (t) => t.replace(/“[^“”]*”|(?<![\p{L}\p{N}])"(?=\S)[^"“”]*(?<=\S)"(?![\p{L}\p{N}])/gu, ' ')
/** Every string in a file that could show on a page, with where it is. A link in the words keeps its words and loses its address. */
export function* words(x, at = '') {
  if (typeof x === 'string') yield [at, unlinked(x)]
  else if (Array.isArray(x)) for (const [i, v] of x.entries()) yield* words(v, `${at}/${v?.id ?? i}`)
  else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) if (!UNSEEN.test(k)) yield* words(v, `${at}/${k}`)
}
/** What's in these words that's a note to ourselves: which pattern, and the words it caught. */
export function noteIn(text, key = '') {
  if (/^(Probably|On record|Family story)\.?$/.test(text.trim())) return `a label from the research, "${text}"`
  if (!/\s/.test(text)) return null // one word alone is an id, a date or a name
  for (const [what, by, quotes, only] of NOTES) { if ((what === '“you”' && key === 'reads') || (only && !only.test(key))) continue; /* a record's own words, line by line */ const m = by.exec(quotes ? text : unquoted(text)); if (m) return `${what}, "${m[0]}"` }
  return null
}
/** Each place a note got through: the page, the pattern and the line. `allowed` are the few places somebody has looked at and said yes to. */
export const notesIn = (x, name, allowed = []) => [...words(x, name)].flatMap(([at, text]) => { const n = noteIn(text, at.split('/').at(-1)); return n && !allowed.some((a) => at.endsWith(a)) ? [`A note to ourselves would show on a page. ${at} has ${n}: ${text}`] : [] })
