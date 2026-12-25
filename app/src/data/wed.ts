/** Reads "his wife, Mary" and "her husband, Benjamin" in a line, and only when "his" and "her" can be nobody but one of the two. */
interface Named { full: string; short: string; first: string; last: string }
const HERE = /\b([Hh]is|[Hh]er)\s+(?:(?:first|second|third|fourth|last|late|new|young|former|future|beloved)\s+)?(?:wife|husband),?\s+(\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*)/gu
/** What a sentence can open with that isn't somebody */
const OPENS = /^(He|She|His|Her|They|Their|The|A|An|It|Its|This|That|These|In|On|At|By|As|For|From|To|With|After|Before|When|While|Until|Since|Between|About|Around|During|Later|Then|There|Both|Once|One|Two|No|Another)$/
const MONTH = /^(January|February|March|April|May|June|July|August|September|October|November|December)$/
/** Somebody else the "his" or "her" could be about */
const KIN = /\b((grand|step|great-)*(father|mother|son|daughter|child|children|brother|sister|uncle|aunt|cousin|nephew|niece|parents?)|brothers|sisters|sons|daughters|neighbou?rs?|friends?|man|woman|widow|widower|minister|captain|master|owner|partner|him|somebody|someone)\b/i
const words = (n: Named) => new Set([n.full, n.short, n.first, n.last].flatMap((s) => (s || '').split(/\s+/)).filter(Boolean))
const bare = (w: string) => w.replace(/['’]s?$/, '').replace(/\.$/, '')

/** Whether everybody spoken of so far is `who`. `known` says whether a word is somebody's first name in the family. */
function onlyAbout(before: string, who: Named, known: (w: string) => boolean): boolean {
  if (KIN.test(before)) return false
  const own = words(who)
  // "Robert and his wife" is about Robert, whoever's page it's on.
  const joined = /([\p{L}'’-]+),?\s+and\s+$/u.exec(before)
  if (joined && !/^(he|she)$/i.test(joined[1]) && !own.has(joined[1])) return false
  let place = false
  for (const m of before.matchAll(/\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*/gu)) {
    const at = before.slice(0, m.index), opens = !at.trim() || /[.!?:;]["”’]?\s+$/.test(at)
    let run = m[0].split(/\s+/).map(bare)
    if (opens && OPENS.test(run[0])) run = run.slice(1)
    run = run.filter((w) => !MONTH.test(w))
    if (!run.length || run.every((w) => own.has(w))) { place = false; continue }
    const spot = !opens && (/\b(in|at)\s+$/i.test(at) || (/\b(to|from|near|of|into|through|for|toward|outside)\s+$/i.test(at) || (place && /,\s+$/.test(at))) && !known(run[0]))
    if (!spot) return false
    place = true
  }
  return true
}

/** Whether a line on a's page says a and b were husband and wife. `can` is whether "his" or "her" fits somebody. */
export function callsThemWed(text: string, a: Named, b: Named, known: (w: string) => boolean, can: (who: 'a' | 'b', word: 'his' | 'her') => boolean): boolean {
  const both = new Set([...words(a), ...words(b)])
  for (const m of text.matchAll(HERE)) {
    const said = m[2].split(/\s+/), rest = said.slice(1).map((w) => w.replace(/\.$/, '')), word = m[1].toLowerCase() as 'his' | 'her'
    // "His wife, Mary's mother" isn't Mary, and another last name is another person.
    if (said.some((w) => /['’]s?$/.test(w)) || !rest.every((w) => w.length === 1 || both.has(w))) continue
    const name = said[0].replace(/\.$/, ''), before = text.slice(0, m.index)
    if (name === b.first && can('a', word) && onlyAbout(before, a, known)) return true
    // On the page of the one who's named, the other has to be there by name: "Robert left his wife, Mary, the farm".
    if (name === a.first && can('b', word) && [b.first, b.last].some((n) => n && new RegExp(`(^|[^\\p{L}])${n}([^\\p{L}]|$)`, 'u').test(before)) && onlyAbout(before, b, known)) return true
  }
  return false
}

/** Whether a line has `n` in it by name. A last name alone could be anybody's in the family, so it takes their first name, and "Mary Finch" isn't Mary Quill. Old
 *  records spell a name many ways, so only its consonants have to agree. */
const bones = (w: string) => w.toLowerCase().replace(/[aeiouy]/g, '')
function names(text: string, n: Named): boolean {
  const own = words(n), sounds = new Set([...own].map(bones))
  if (!n.first) return false
  for (const m of text.matchAll(/\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*/gu)) {
    const run = m[0].split(/\s+/).map(bare), i = run.indexOf(n.first), next = run[i + 1]
    if (i >= 0 && (!next || sounds.has(bones(next)) || next.length === 1 || MONTH.test(next))) return true
  }
  return false
}
/** Whether a line on a's page says "married" about a and b. It has to name b, and the word can't be about somebody else: "His sister Mary married Tom" isn't his wife, Mary. */
export function saysTheyWed(text: string, a: Named, b: Named, known: (w: string) => boolean): boolean {
  if (!names(text, b)) return false
  const both = new Set([...words(a), ...words(b)])
  for (const m of text.matchAll(/\bmarried\b/gi)) {
    const before = text.slice(0, m.index).split(/[.!?;]["”’]?\s+(?=\p{Lu})/u).pop()!, kin = before.search(KIN)
    if (kin >= 0 && !/\b(he|she|they)\b|\bas\s+$/i.test(before.slice(kin))) continue
    const who = /(\p{Lu}[\p{L}'’-]*)(?:\s+\p{Lu}[\p{L}.'’-]*)*,?\s+(?:who\s+)?$/u.exec(before)?.[1]
    if (who && known(who) && !both.has(who)) continue
    return true
  }
  return false
}

/** Whether a record or a gravestone in its own words calls two people husband and wife: "Amos Quill & Mary his wife", "Mary, wife of Amos Quill", "Amos Quill, wife Mary".
 *  It has to name both, and the word has to join the two. A stone is often all capitals, and somebody can be there by a middle name. */
export function recordWeds(text: string, a: Named, b: Named): boolean {
  if (!/\b(wife|husband|married)\b/i.test(text)) return false
  const t = text.replace(/[“”"\[\]]/g, ''), last = (n: Named) => new Set(n.last.toLowerCase().split(/\s+/))
  const given = (n: Named) => [...new Set([n.first, ...n.full.split(/[\s“”"()]+/)])].filter((w) => w.length > 2 && !last(n).has(w.toLowerCase())).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const X = given(a), Y = given(b); if (!X || !Y) return false
  const N = "(?<![\\p{L}'’-])", E = "(?![\\p{L}'’-])", rest = "(?: \\p{Lu}[\\p{L}.]*){0,3}", one = (x: string, y: string) => [
    `${N}(?:${x})${E}${rest},? (?:and|&) (?:his |her )?(?:wife|husband),? (?:${y})${E}`,            // Amos Quill and his wife, Mary
    `${N}(?:${x})${E}${rest},? (?:and|&) (?:${y})${E}${rest},? (?:his|her) (?:wife|husband)`,       // Amos Quill & Mary his wife
    `${N}(?:${x})${E}${rest},? (?:his |her )?(?:wife|husband),? (?:${y})${E}`,                      // Amos Quill, wife Mary
    `${N}(?:${y})${E}${rest}[.,]? (?:the )?(?:wife|husband) of (?:${x})${E}`,                          // Mary, wife of Amos Quill
    `${N}(?:${y})${E}${rest} (?:was |is )?married to (?:${x})${E}`,                                 // Mary was married to Amos
    `${N}(?:${x})${E}${rest}(?:[\\s\\d.,-]|(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*\\b)+(?:${y})${E}${rest},? (?:his|her) (?:wife|husband)`, // a stone: AMOS QUILL MAY 2, 1801 FEB 12, 1882 MARY HIS WIFE
  ]
  return [...one(X, Y), ...one(Y, X)].some((r) => new RegExp(r, 'iu').test(t))
}
