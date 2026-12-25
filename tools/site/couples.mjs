// Husbands and wives can't go missing quietly. Most marriages on the site are read from the words of a line, so rewording one could turn a wife into
// "Tom's mother" with nobody noticing. The build stops and names the couple when that happens.
import { around, buildFamily, spouseWord } from '../../app/src/data/family.ts'

const SAID = /\b(wife|husband|spouse|married)\b/i, NOT = /\b(not|never)\b/i
const pair = (a, b) => [a, b].sort().join('+')

/** Every couple who are husband and wife on both of their pages, read from the rows a visitor sees. */
export function marriedOn(site) {
  const f = buildFamily(site), says = (p, w) => { const word = p && w && spouseWord(f, p, w); return !!word && !NOT.test(word) && around(f, p).flat().flatMap((r) => ('more' in r ? r.rows : [r])).some((r) => r.person.id === w.id && r.role.startsWith(word)) }
  return [...new Set([...site.people, ...(site.relatives ?? [])].flatMap((p) => p.spouses.filter((id) => says(f.get(p.id), f.get(id)) && says(f.get(id), f.get(p.id))).map((id) => pair(p.id, id))))].sort()
}

/** The couples this site has lost: ones the family file itself calls husband or wife, and ones an earlier build showed as married (`before`).
 *  `looked` has the couples somebody has looked at and let go, each with the reason. A couple the file says never married isn't lost. */
export function lostCouples(family, site, { before = [], looked = {} } = {}) {
  const all = new Map([...family.people, ...(family.relatives ?? [])].map((p) => [p.id, p])), now = new Set(marriedOn(site))
  const words = [...all.values()].flatMap((p) => Object.entries(p.spouseSays ?? {}).map(([id, w]) => [pair(p.id, id), String(w ?? '')]))
  const never = new Set(words.filter(([, w]) => NOT.test(w)).map(([k]) => k)), said = new Set(words.filter(([k, w]) => SAID.test(w) && !never.has(k)).map(([k]) => k))
  const who = (k) => `${k.split('+').map((id) => all.get(id)?.name?.short || all.get(id)?.name?.full || 'somebody with no name').join(' and ')} (${k})`
  return [...new Set([...said, ...before])].filter((k) => !now.has(k) && !never.has(k) && !looked[k] && (said.has(k) || k.split('+').every((id) => all.has(id)))).sort()
    .map((k) => (said.has(k) ? `The family file calls ${who(k)} husband and wife, and the site doesn't` : `${who(k)} were husband and wife on the site before this build, and now they aren't. Say what they were in the family file (spouseSays), or add "${k}" to site-content/couples-looked-at.json with the reason`))
}
