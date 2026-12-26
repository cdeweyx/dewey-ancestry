import type { Person, Picture } from './types.ts'

/** A piece of what we say a line comes from. With a picture, it's a record that page has a picture of. */
export interface Piece { text: string; paper?: Picture }

const YEAR = '(1[5-9]\\d\\d|20\\d\\d)', DAY = '(?:January|February|March|April|May|June|July|August|September|October|November|December) \\d{1,2}, '
/** A name with a capital, kept as `in`: the picture's own source has to have it too. */
const IN = '(?<in>\\p{Lu}\\p{L}+)'
const CENSUS = /\bcensus\b/i, NOT_CENSUS = /\bstate census\b|\bindex to the\b|\bNorway\b/i, MEN = /\bcensus of 1664 to 1666\b/i, BOOK = /\b(?:church book|parish)\b/i, HISTORY = /\bHistory of\b|\bBiographical Record of\b/i
/** A kind of record: how a source names it, with its year, and how a picture's own source names the same kind. */
const KINDS: { say: string; is: RegExp; not?: RegExp; /** The place in the source isn't in the picture's */ anywhere?: true }[] = [
  { say: `${YEAR} census index`, is: /\bindex to the \d{4} census/i },
  { say: `${YEAR} (?:\\p{Lu}\\p{L}+ )+state census`, is: /\bstate census\b/i },
  { say: `${YEAR} census of Norway`, is: /\bNorway\b.*\bcensus\b|\bcensus of Norway\b/i },
  { say: `(166[4-6]) census(?! of )`, is: MEN, anywhere: true },
  { say: `${YEAR} (?:US )?census(?:es)?(?! index| of )`, is: CENSUS, not: NOT_CENSUS },
  { say: `${IN} city directory, ${YEAR}`, is: /\bcity directory\b/i },
  { say: `${YEAR} ${IN} directory`, is: /\bcity directory\b/i },
  { say: `${IN} list of residents, (?:${DAY})?${YEAR}`, is: /\blist of residents\b/i },
  { say: `(?:\\p{Lu}\\p{L}+(?: \\p{Lu}\\p{L}+)*(?:, \\p{Lu}\\p{L}+)?,? )?marriage record, ${YEAR}|${YEAR} marriage record`, is: /\bmarriage record\b/i },
  { say: `[Dd]raft card, ${YEAR}`, is: /\bdraft cards?\b/i, anywhere: true }, // somebody has one that year, wherever they lived
  { say: `(?:\\p{Lu}\\p{L}+ )?emigrant book, (?:${DAY})?${YEAR}`, is: /\bemigrant book\b/i },
  { say: `${IN} passenger list, ${YEAR}`, is: /\bpassenger lists?\b/i },
  { say: `[Pp]assenger list of the \\p{Lu}\\p{L}+, (?:London, \\p{Lu}\\p{L}+ )?${YEAR}`, is: /\bpassenger list\b|\bOriginal Lists of Persons\b/i },
  { say: `${YEAR} list of men and boys`, is: MEN, anywhere: true },
  { say: `${YEAR} newspaper notice|[Dd]eath notice, ${YEAR}`, is: /\bdeath notice\b/i },
  { say: `[Cc]ounty history of ${YEAR}`, is: HISTORY },
  { say: `${IN} County history, ${YEAR}`, is: HISTORY },
  { say: `History of ${IN}[^.;\\d]*, ${YEAR}`, is: HISTORY },
  { say: `${IN} College catalogue, ${YEAR}-\\d\\d`, is: /\bcatalogue\b/i },
  { say: `(?:The|\\p{Lu}\\p{L}+['’]s) will, ${IN} County, \\p{Lu}\\p{L}+, ${DAY}${YEAR}`, is: /\bwill book\b/i },
  { say: `Church book, ${IN}, Norway, ${YEAR}(?!,? and \\d|, \\d)`, is: BOOK },
]
/** Several years that share one kind: "1900 and 1910 censuses", "Church book, Gran, Norway, 1885 and 1899". Each year is its own record. */
const LISTS: { say: string; is: RegExp; not?: RegExp; anywhere?: true }[] = [
  { say: `(?<years>${YEAR}(?:, ${YEAR})*,? and ${YEAR}) (?:US )?censuses`, is: CENSUS, not: NOT_CENSUS },
  { say: `(?<years>${YEAR}(?:, ${YEAR})*,? and ${YEAR}) lists of men and boys`, is: MEN, anywhere: true },
  { say: `Church book, ${IN}, Norway, (?<years>${YEAR}(?:, ${YEAR})*,? and ${YEAR})(?! census)`, is: BOOK },
]
/** Words with capitals, like a newspaper's name or a town's. */
const NAME = "\\p{Lu}[\\p{L}’']+(?: (?:of|the|\\p{Lu}[\\p{L}’']+))*"
const every = (say: string, s: string) => [...s.matchAll(new RegExp(`(?<!\\p{L})(?:${say})`, 'gu'))]
/** Where the record is from, when the source goes on to say: ", Kent County, Ohio". */
const placeAfter = (rest: string) => /^((?:, (?:\p{Lu}[\p{L}.]+)(?: \p{Lu}[\p{L}.]+)*)+)/u.exec(rest)?.[1].slice(2).split(', ') ?? []

/** Whether two pictures are of one page, from where we say they came from: the same words, or one of them says less, like a close look at one line. */
const pageOf = (x: Picture) => x.source.replace(/\. Our scan .*$/, '').replace(/, lines? .*$/, '')
const onePage = (x: Picture, y: Picture) => pageOf(x).startsWith(pageOf(y)) || pageOf(y).startsWith(pageOf(x))

/**
 * What a line comes from, in pieces, with the records there's a picture of. The kind, the year and the place all have to agree, and the
 * picture has to be on the page these words are on, and not kept for one story, so a press never opens another paper than the one it names.
 * Anything less stays plain words.
 */
export function papersIn(p: Pick<Person, 'pictures'>, source: string): Piece[] {
  const all = p.pictures.filter((x) => x.kind === 'Record' && x.wall !== false), found: { at: number; end: number; paper: Picture }[] = []
  // Two pictures of one page are the same paper. Two pages are not, and then nobody can say which one is meant.
  const add = (at: number, text: string, fits: Picture[]) => { const end = at + text.length; if (fits.length && fits.every((x) => onePage(x, fits[0])) && !found.some((x) => at < x.end && x.at < end)) found.push({ at, end, paper: fits[0] }) }
  if (!all.length) return [{ text: source }]
  const of = (k: { is: RegExp; not?: RegExp; anywhere?: true }, year: number, name: string | undefined, rest: string) => {
    // "Page 10" or "house 169" in the source has to be in the picture's too.
    const place = placeAfter(rest), pages = [...rest.split(/[;(.]| and |\b1[5-9]\d\d\b/)[0].matchAll(/\b(?:page|house|sheet) \w+/g)].map((m) => m[0]), last = place.at(-1), fits = all.filter((x) => x.year === year && k.is.test(x.source) && !k.not?.test(x.source) && (k.anywhere || place.every((w) => (w !== last && !/ County$/.test(w)) || x.source.includes(w))) && (!name || x.source.includes(name)) && pages.every((s) => x.source.includes(s)))
    const same = place.length > 1 ? fits.filter((x) => x.source.includes(place[0])) : []
    return same.length ? same : fits
  }
  for (const k of LISTS) for (const m of every(k.say, source)) {
    const from = m.index + m[0].indexOf(m.groups!.years)
    for (const y of m.groups!.years.matchAll(/\d{4}/g)) add(from + y.index, y[0], of(k, Number(y[0]), m.groups!.in, source.slice(m.index + m[0].length)))
  }
  for (const k of KINDS) for (const m of every(k.say, source)) add(m.index, m[0], of(k, Number(m.slice(1).find((x) => /^\d{4}$/.test(x ?? ''))), m.groups?.in, source.slice(m.index + m[0].length)))
  // A card by its number, and a newspaper or a sworn statement by its full date.
  for (const m of every('(?:(?!(?:The|An?|His|Her|Their) )\\p{Lu}\\p{L}+ )?[Ee]nrollment card (\\d+)', source)) add(m.index, m[0], all.filter((x) => new RegExp(`\\benrollment cards\\b.*\\bcard ${m[1]}\\b`).test(x.source)))
  // The town can come between the newspaper's name and the date. The words may start sooner than the name does, so they're cut to what the picture says.
  for (const m of every(`(?:The )?${NAME}(?:, (?:The )?${NAME})*, ${DAY}${YEAR}`, source)) {
    const least = new RegExp(`[^, ][^,]*, ${DAY}\\d{4}$`).exec(m[0])!.index
    for (let at = 0; at <= least; at = m[0].indexOf(', ', at) + 2) { const text = m[0].slice(at), fits = all.filter((x) => x.source.includes(text)); if (fits.length) { add(m.index + m[0].length - text.length, text, fits); break } }
  }
  for (const m of every(`(?:\\p{Lu}[\\p{L}’' ]*?['’]s )?sworn (?:statement|testimony), (${DAY}\\d{4})`, source)) add(m.index, m[0], all.filter((x) => x.source.includes(m[1]) && /\b(?:affidavit|testimony)\b/.test(x.source)))
  const out: Piece[] = []; let at = 0
  for (const x of found.sort((a, b) => a.at - b.at)) { if (x.at > at) out.push({ text: source.slice(at, x.at) }); out.push({ text: source.slice(x.at, x.end), paper: x.paper }); at = x.end }
  if (at < source.length) out.push({ text: source.slice(at) })
  return out
}
