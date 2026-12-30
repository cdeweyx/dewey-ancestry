import { check } from './errors.ts'
import type { Row } from './tree.ts'

interface Line { tag: string; value: string; id?: string; children: Line[]; at: number }
const problem = (l: Line) => 'Check GEDCOM line ' + l.at + '. '
const many = (l: Line, tag: string) => l.children.filter(x => x.tag === tag)
function one(l: Line, tag: string) {
  const matches = many(l, tag)
  check(matches.length <= 1, problem(l) + 'A field appears more than once.')
  return matches.at(0)
}
function ref(l: Line) {
  const m = /^@([A-Za-z0-9_-]{1,64})@$/.exec(l.value)
  check(m && m[1] !== 'VOID', problem(l) + 'Expected one record reference.')
  return m[1]
}

function records(text: string) {
  const roots: Line[] = [], stack: Line[] = [], ids = new Set<string>()
  for (const [i, raw] of text.trimEnd().split(/\r\n?|\n/).entries()) {
    const m = /^(\d{1,2}) (?:@([A-Za-z0-9_-]{1,64})@ )?([A-Z_][A-Z_0-9]*)(?: (.*))?$/.exec(raw)
    check(m && +m[1] <= stack.length && (!m[2] || +m[1] === 0), 'Check GEDCOM structure at line ' + (i + 1) + '.')
    const line: Line = { tag: m[3], value: m[4]?.trim() ?? '', id: m[2], children: [], at: i + 1 }
    if (line.id) {
      check(line.id !== 'VOID' && !ids.has(line.id), problem(line) + 'Duplicate or invalid record ID.')
      ids.add(line.id)
    }
    // Catch relationship extensions even inside an otherwise omitted subtree.
    const parent = stack[+m[1] - 1]?.tag
    if (['HUSB', 'WIFE', 'CHIL'].includes(line.tag)) check(parent === 'FAM' && +m[1] === 1, problem(line) + 'Unexpected family link.')
    if (['FAMC', 'FAMS'].includes(line.tag)) check(parent === 'INDI' && +m[1] === 1, problem(line) + 'Unexpected family link.')
    check(!/^(ADOP|ASSO|PEDI|STAT|RELA|SLGC|_.*(REL|FATH|MOTH|PARENT|CHIL|ADOP))/.test(line.tag), problem(line) + 'This relationship qualifier isn’t supported.')
    stack.length = +m[1]
    if (stack.length) stack.at(-1)!.children.push(line)
    else roots.push(line)
    stack.push(line)
  }
  const head = roots.shift(), end = roots.pop()
  check(head?.tag === 'HEAD' && !head.id && !head.value && end?.tag === 'TRLR' && !end.children.length && !end.id && !end.value, 'Include the GEDCOM header and trailer.')
  const ged = one(head, 'GEDC'), version = ged && one(ged, 'VERS')?.value
  const form = ged && one(ged, 'FORM')
  check(!form || form.value === 'LINEAGE-LINKED', 'Only lineage-linked GEDCOM files are supported.')
  const encoding = one(head, 'CHAR')?.value.toUpperCase()
  check(version && /^(5\.5\.1|7\.0(?:\.\d+)?)$/.test(version) && (encoding === 'UTF-8' || (!encoding && version.startsWith('7.'))), 'Export UTF-8 GEDCOM 5.5.1 or 7.0.')
  return { roots, madeUp: many(head, 'NOTE').some(line => line.value === 'Made-up Merrows') }
}

export function readGedcom(text: string) {
  const people = new Map<string, Row>(), families = new Map<string, Line>()
  const pairs: [string, string][] = [], omissions = new Set<string>()
  const links: { id: string; ref: Line }[] = []
  const metadata = new Set(['NOTE', 'SNOTE', 'SOUR', 'OBJE', 'CHAN', 'REFN', 'RIN', 'UID', 'EXID', 'CREA'])
  function fields(l: Line, tags: string[]) {
    for (const c of l.children) if (!tags.includes(c.tag)) {
      check(metadata.has(c.tag) || (l.tag === 'INDI' && ['SEX', 'OCCU', 'RESI', 'BURI'].includes(c.tag)) ||
        (l.tag === 'NAME' && ['GIVN', 'SURN', 'NSFX', 'NPFX', 'SPFX', 'NICK'].includes(c.tag)) ||
        (l.tag === 'PLAC' && ['FORM', 'MAP'].includes(c.tag)), problem(c) + 'This field or relationship isn’t supported. Export a simpler copy.')
      omissions.add('extra fields, notes, sources or media')
    }
  }
  const { roots, madeUp } = records(text)
  for (const l of roots) {
    if (['SUBM', 'REPO', 'SOUR', 'NOTE', 'SNOTE', 'OBJE'].includes(l.tag)) {
      omissions.add('supporting records')
      continue
    }
    check(l.id && !l.value && ['INDI', 'FAM'].includes(l.tag), problem(l) + 'Unsupported record or missing ID.')
    if (l.tag === 'FAM') { families.set(l.id, l); continue }
    fields(l, ['NAME', 'BIRT', 'DEAT', 'FAMC', 'FAMS'])
    const name = one(l, 'NAME')
    check(name && /^[^/]*(?:\/[^/]*\/[^/]*)?$/.test(name.value), problem(l) + 'Include one plain name.')
    fields(name, [])
    const row: Row = { id: l.id, name: name.value.replaceAll('/', ' ').replace(/ +/g, ' ').trim(), parents: [] }
    for (const tag of ['BIRT', 'DEAT']) {
      const event = one(l, tag)
      if (!event) continue
      fields(event, ['DATE', 'PLAC'])
      const date = one(event, 'DATE'), place = one(event, 'PLAC')
      check(event.value === 'Y' || (!event.value && (date || place)), problem(event) + 'Use an event with a year, place or Y.')
      if (tag === 'DEAT') row.living = false
      else if (!date && !place) omissions.add('birth flags without a date or place')
      if (place) {
        fields(place, [])
        row[tag === 'BIRT' ? 'bornPlace' : 'diedPlace'] = place.value
      }
      if (date) {
        fields(date, [])
        const m = /^(?:(?:(0?[1-9]|[12]\d|3[01]) )?(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC) )?(\d{4})$/.exec(date.value)
        check(m, problem(date) + 'Use an exact year or Gregorian date. Ranges and estimates aren’t supported.')
        const year = Number(m[3])
        if (m[2]) {
          const month = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(m[2])
          check(!m[1] || Number(m[1]) <= new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), problem(date) + 'Check the day of the month.')
          omissions.add('months and days')
        }
        row[tag === 'BIRT' ? 'born' : 'died'] = year
      }
    }
    const seen = new Set<string>()
    one(l, 'FAMC')
    for (const link of [...many(l, 'FAMC'), ...many(l, 'FAMS')]) {
      fields(link, [])
      check(!seen.has(ref(link)), problem(link) + 'Repeated family link.')
      seen.add(ref(link))
      links.push({ id: row.id, ref: link })
    }
    people.set(row.id, row)
  }
  const memberships = new Map<string, Set<string>>(), paired = new Set<string>()
  for (const [id, l] of families) {
    fields(l, ['HUSB', 'WIFE', 'CHIL', 'MARR'])
    const adults = [one(l, 'HUSB'), one(l, 'WIFE')].filter((x): x is Line => !!x)
    const kids = many(l, 'CHIL'), members = new Set<string>()
    for (const link of [...adults, ...kids]) {
      fields(link, [])
      const person = ref(link)
      check(people.has(person) && !members.has(person), problem(link) + 'Missing or repeated person in a family.')
      members.add(person)
      memberships.set(id, members)
    }
    check(adults.length && members.size >= 2, problem(l) + 'Include a parent and child or two partners.')
    const marriage = one(l, 'MARR')
    if (marriage) {
      check(adults.length === 2 && (!marriage.value || marriage.value === 'Y'), problem(marriage) + 'Check the marriage link.')
      fields(marriage, ['DATE', 'PLAC'])
      omissions.add('marriage details')
    }
    if (adults.length === 2) {
      const pair: [string, string] = [ref(adults[0]), ref(adults[1])]
      const key = [...pair].sort().join(':')
      check(!paired.has(key), problem(l) + 'Two families have the same pair of adults.')
      paired.add(key)
      pairs.push(pair)
    }
    for (const child of kids) {
      const p = people.get(ref(child))!
      check(!p.parents.length, problem(child) + 'Multiple parent families aren’t supported.')
      p.parents = adults.map(ref)
    }
  }
  for (const { id, ref: link } of links) {
    const key = ref(link), family = families.get(key)
    check(family && memberships.get(key)?.has(id) && many(family, 'CHIL').some(c => ref(c) === id) === (link.tag === 'FAMC'), problem(link) + 'Check the matching family record.')
  }
  return { people: [...people.values()], pairs, omissions, madeUp }
}
