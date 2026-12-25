/** Reads "his wife, Mary" and "her husband, Benjamin" in a line, and only when "his" and "her" can be nobody but one of the two. */
interface Named { full: string; short: string; first: string; last: string }
const HERE = /\b([Hh]is|[Hh]er)\s+(?:(?:first|second|third|fourth|last|late|new|young|former|future|beloved)\s+)?(?:wife|husband),?\s+(\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*)*)/gu
/** What a sentence can open with that isn't somebody */
const OPENS = /^(He|She|His|Her|They|Their|The|A|An|It|Its|This|That|These|In|On|At|By|As|For|From|To|With|After|Before|When|While|Until|Since|Between|About|Around|During|Later|Then|There|Both|Once|One|Two|No|Another|Living)$/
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
/** One sentence or clause at a time. The full stop in "James L. Finch" or "Rev. Finch" doesn't end one. */
const TITLE = /^(Rev|Dr|Mr|Mrs|Miss|Ms|Capt|Captain|Col|Lt|Maj|Gen|Sgt|Dea|Deacon|St|Widow)$/
function sentences(text: string): string[] {
  const out: string[] = []; let from = 0
  for (const m of text.matchAll(/([\p{L}\d]*)(?:;|[.!?]+["”’)]*)\s+(?=["“‘(]?(\p{Lu}[\p{L}'’-]*)?)/gu)) {
    if (!m[0].includes(';') && (!m[2] || ((/^\p{Lu}$/u.test(m[1]) || TITLE.test(m[1])) && !OPENS.test(m[2])))) continue
    out.push(text.slice(from, m.index + m[0].length).trim()); from = m.index + m[0].length
  }
  return [...out, text.slice(from).trim()]
}
const RUN = "\\p{Lu}[\\p{L}.'’-]*(?:\\s+\\p{Lu}[\\p{L}.'’-]*)*"
/** What can stand between somebody's name and "married": "Mary, who had later", "Mary was" */
const HELP = '(?:(?:who|was|were|is|are|had|has|have|been|being|got|first|then|later|soon|once|again|also|newly|just|never|not)\\s+)*'
/** Right after "married": "Mary", "to Mary", "first to Mary", "his cousin Mary", "a Miss Quill" */
const WHOM = new RegExp(`^\\s+(?:(?:first|second|secondly|again|then|later|twice)[\\s,:]+)*(?:to\\s+)?["“]?(?:(?:a|an|the|his|her|young|widow|cousin|neighbou?r|sweetheart|first|second|third)\\s*,?\\s+)*(${RUN})`, 'u')
/** Or after the day and the place: "married on May 8 in Salem to Mary" */
const WHOM_LATER = new RegExp(`^(?:[\\s,]+(?:in|at|on|by|near|about|around|of|the|early|late|spring|summer|fall|winter|[\\p{Lu}\\d][\\p{L}\\d.'’-]*))+,?\\s+to\\s+(${RUN})`, 'u')
/** Words that say it didn't happen, or only might have */
const DIDNT = /\b(never|not|nor|neither|nearly|almost|cannot|engaged|refused|hoped|planned|promised|wanted|meant|intended|(to|of) (be|get|getting)|(was|were) to have|(may|might|could|would|should) (\w+ )?have)\b|n['’]t\b/
const UNSURE = /\b([Nn]o (record|proof|sign|evidence)|[Nn]othing|[Nn]obody|[Nn]o one|whether|if|If|unless|doubt|denied)\b/

/** Whether these words are n: by first name, or by last name after a title, as in "a Miss Quill". "Mary's cousin" is somebody else. */
function isThem(run: string, n: Named): boolean {
  if (/['’]s?\.?$/.test(run) || /['’]s?\s/.test(run)) return false
  const said = run.split(/\s+/).map(bare), plain = said.filter((w) => !TITLE.test(w))
  return names(plain.join(' '), n) || (plain.length < said.length && plain.length === 1 && !!n.last && n.last.split(/\s+/).some((w) => bones(w) === bones(plain[0])))
}
/** Whether a line on a's page says "married" about a and b. The same clause has to name b and say it happened, so "Mary never married Amos", "engaged to be married
 *  to Mary" and "Married Ruth, a friend of Mary" don't count. The word can't be about somebody else either: "His sister Mary married Tom" isn't his wife, Mary. */
export function saysTheyWed(text: string, a: Named, b: Named, known: (w: string) => boolean): boolean {
  for (const s of sentences(text)) for (const m of s.matchAll(/\bmarried\b/gi)) {
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length)
    const part = before.split(/[,;:]\s+|\s+but\s+/).pop()!, near = part.split(/\b(?:and|when|before|after|while|until|because|then|that)\b/).pop()!
    if (/\?["”’]?$/.test(s) || DIDNT.test(near.trimStart().replace(/^\p{Lu}/u, (c) => c.toLowerCase())) || UNSURE.test(part) || /\b([Nn]ever|not),/.test(before)) continue
    let whom = WHOM.exec(after)
    if (!whom || MONTH.test(bare(whom[1].split(/\s+/)[0]))) whom = WHOM_LATER.exec(after)
    // "A minister married Amos and Mary"
    const other = whom && new RegExp(`^\\s+and\\s+(${RUN})`, 'u').exec(after.slice(whom[0].length))?.[1]
    if (whom && other && ((isThem(whom[1], a) && isThem(other, b)) || (isThem(whom[1], b) && isThem(other, a)))) return true
    const kin = before.search(KIN)
    if (kin >= 0 && !/\b(he|she|they)\b|\bas\s+$/i.test(before.slice(kin))) continue

    // Who did: the name right before the word, or the one the sentence opens with when there's no "he" or "she" since.
    const two = new RegExp(`(${RUN}|\\b[Hh]e|\\b[Ss]he)\\s+and\\s+(${RUN}|he|she)\\s+${HELP}$`, 'u').exec(before)
    const next = new RegExp(`(${RUN})(,?)\\s+(${HELP})$`, 'u').exec(before), lead = new RegExp(`^(${RUN})\\s+\\p{Ll}`, 'u').exec(before)
    const place = next && /\b(in|at|near|of|from|to|on|by)\s+(\p{Lu}[^\s,]*(\s+\p{Lu}[^\s,]*)*,\s+)*$/u.test(before.slice(0, next.index))
    let who = next && !place && !OPENS.test(next[1]) && (!next[2] || /\bwho\b/.test(next[3]) || known(bare(next[1].split(/\s+/)[0]))) ? next[1] : ''
    if (!who && lead && !OPENS.test(lead[1]) && !/\b(he|she|they)\b/i.test(before) && (known(bare(lead[1].split(/\s+/)[0])) || isThem(lead[1], a) || isThem(lead[1], b))) who = lead[1]

    if (whom) {
      if (isThem(whom[1], b) && (!who || isThem(who, a) || who.split(/\s+/).map(bare).every((w) => words(a).has(w)))) return true
      if (who && isThem(whom[1], a) && isThem(who, b)) return true
    } else if (two) {
      // "Amos and Mary were married in Salem", "She and Amos married"
      const [x, y] = [two[1], two[2]], is = (w: string, n: Named) => /^(he|she)$/i.test(w) || isThem(w, n)
      if ((isThem(x, b) && is(y, a)) || (isThem(y, b) && is(x, a))) return true
    }
  }
  return false
}

/** Whether a record or a gravestone in its own words calls two people husband and wife: "Amos Quill & Mary his wife", "Mary, wife of Amos Quill", "Amos Quill, wife Mary".
 *  It has to name both, and the word has to join the two. A stone is often all capitals, and somebody can be there by a middle name. */
export function recordWeds(text: string, a: Named, b: Named): boolean {
  if (!/\b(wife|husband|married)\b/i.test(text)) return false
  const t = text.replace(/[“”"\[\]]/g, ''), last = (n: Named) => new Set(n.last.toLowerCase().split(/\s+/))
  const given = (n: Named) => [...new Set([n.first, ...n.full.split(/[\s“”"()]+/)])].filter((w) => w.length > 2 && !last(n).has(w.toLowerCase())).flatMap((w) => [w, w.toUpperCase()]).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  const X = given(a), Y = given(b); if (!X || !Y) return false
  const N = "(?<![\\p{L}'’-])", E = "(?![\\p{L}'’-])", rest = "(?: \\p{Lu}[\\p{L}.]*){0,3}", one = (x: string, y: string) => [
    `${N}(?:${x})${E}${rest},? (?:and|&) (?:his |her )?(?:wife|husband),? (?:${y})${E}`,            // Amos Quill and his wife, Mary
    `${N}(?:${x})${E}${rest},? (?:and|&) (?:${y})${E}${rest},? (?:his|her) (?:wife|husband)`,       // Amos Quill & Mary his wife
    `${N}(?:${x})${E}${rest},? (?:his |her )?(?:wife|husband),? (?:${y})${E}`,                      // Amos Quill, wife Mary
    `${N}(?:${y})${E}${rest}[.,]? (?:the )?(?:wife|husband) of (?:${x})${E}`,                          // Mary, wife of Amos Quill
    `${N}(?:${y})${E}${rest} (?:was |is )?married to (?:${x})${E}`,                                 // Mary was married to Amos
    `${N}(?:${x})${E}${rest}(?:[\\s\\d.,-]|(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-zA-Z]*\\b)+(?:${y})${E}${rest},? (?:his|her) (?:wife|husband)`, // a stone: AMOS QUILL MAY 2, 1801 FEB 12, 1882 MARY HIS WIFE
  ]
  // Any case for the small words, and never for what a name can be: "Mary was never married to Amos" has no name between "Mary" and "married".
  const any = (r: string) => r.replace(/\b(and|the|his|her|wife|husband|of|was|is|married|to|jan|feb|mar|apr|may|june|july|aug|sept|oct|nov|dec)\b/g, (w) => [...w].map((c) => `[${c}${c.toUpperCase()}]`).join(''))
  return [...one(X, Y), ...one(Y, X)].some((r) => new RegExp(any(r), 'u').test(t))
}
