import { cap, lifespan, type Family } from '../../data/family.ts'
import type { Label, Person, Picture } from '../../data/types.ts'
import type { Cut, Part } from '../../ui/fit.ts'
import { chain, type Life } from './lives.ts'

/** One life in a chain: the years somebody was surely living, and in words. `open` ends are years nobody knows, so they end in dots. */
export interface Lived { p: Person; from: number; to: number; open: [boolean, boolean]; years: string; /** years alive at the same time as the one before, who was born later */ shared: number; /** how we know the two overlapped, and the records that say so */ why: string; records: Picture[] }
interface RawLife { id: string; from: number; to: number | null; open?: [boolean, boolean]; years: string; shared?: number; why?: string; records?: string[] }
interface RawChain { title: string; text: string; label?: string | null; chain?: string | RawLife[] }
/** The file made for this view: parts/views/timeline/moments.json in the data folder. */
interface Raw extends RawChain { id: string; year: number; date?: string; people?: string[]; picture?: string | null; place?: string | null; source?: string; show?: string; /** the part of its picture the words are about, what a phone shows of it, one part or a few under each other, and the lines that matter, from the top */ look?: Part; phone?: Part[]; mark?: [number, number]; small?: Moment['small']; /** the parts above in files of their own, cut when the site was packed (tools/site/cuts.mjs) */ cuts?: (Cut & { use: 'look' | 'phone' | 'small' })[]; /** its source and its place in fewer words, for a phone */ short?: { from?: string; place?: string }; /** the same thing told with a shorter chain */ other?: RawChain }
export interface Told { title: string; text: string; label: Label | null; /** the overlapping lives that stand where its picture would be, the latest first */ chain: Lived[] | null }
/** The words in two pieces, so the label after them never starts a line alone: everything, and the last word. An initial stays with the name it belongs to. */
export function lastWord(words: string): [string, string] {
  const s = words.replace(/ (?=\p{Lu}\.)/gu, '\u00a0'), at = Math.max(s.lastIndexOf(' '), s.lastIndexOf('-')) + 1
  return [s.slice(0, at), s.slice(at)]
}
export interface Moment extends Told { id: string; year: number; date: string; place: string; /** the place in fewer words, for a row */ near: string; /** what its picture is a picture of, in a few words */ brief: string; people: Person[]; pic: Picture | null; /** the part of it that's shown on a computer, and the parts on a phone */ part: Part | null; phone: Part[] | null; mark: [number, number] | null; /** where its small picture looks: left, top and height. `false` when it's too thin to cut */ small: [number, number, number] | false | null; /** those parts in files of their own */ cuts: { part: Cut | null; phone: Cut[] | null; small: Cut | null }; other: Told | null }
const number = (n: number) => ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n)
const LABELS: Label[] = ['On record', 'Probably', 'Family story', "We don't know"]
const label = (v: unknown) => LABELS.find((l) => l === String(v ?? '').replace('’', "'")) ?? null

/** What a moment may show. "words" means never a picture, whatever the file says. "strip" means only the cut strip, with no way from it to the
 *  whole page. A rule we don't know shows nothing. */
export function allowed(x: Picture | undefined, show: string | undefined): Picture | null {
  if (!x || (show && show !== 'strip')) return null
  if (!show) return x
  return x.width > x.height * 2.6 ? { ...x, url: null, line: null, zoom: null } : null
}
const looking = (x: Picture | undefined, look: Raw['look']): Picture | undefined => (x && !x.zoom && look ? { ...x, zoom: look } : x)
/** The words, and the chain when there is one. A chain is either written out, person by person, or a label that says how sure every parent link has to be, and then
 *  who's in it, how many and how far back are worked out from the family file. A chain that can't be shown whole gives nothing. */
function tell(f: Family, m: RawChain, lives: Map<string, Life>, pics: Map<string, Picture>): Told | null {
  if (!m.chain) return { title: m.title, text: m.text, label: label(m.label), chain: null }
  const now = new Date().getFullYear()
  if (Array.isArray(m.chain)) {
    const all = m.chain.flatMap((l): Lived[] => { const p = f.get(l.id); return p ? [{ p, from: l.from, to: l.to ?? now, open: l.open ?? [false, false], years: l.years, shared: l.shared ?? 0, why: l.why ?? '', records: (l.records ?? []).flatMap((id) => pics.get(id) ?? []) }] : [] })
    return all.length === m.chain.length && all.length > 1 ? { title: m.title, text: m.text, label: label(m.label), chain: all } : null
  }
  const allow = label(m.chain), links = allow ? chain(f, lives, allow) : []
  if (links.length < 3) return null
  const fill = (t: string) => t.replaceAll('{Lives}', cap(number(links.length))).replaceAll('{lives}', number(links.length)).replaceAll('{year}', String(links[links.length - 1].life.from))
  const least = LABELS.filter((l) => links.some((x) => x.label === l)).at(-1) ?? null
  return { title: fill(m.title), text: fill(m.text), label: label(m.label) ?? least, chain: links.map(({ life: l, shared }) => ({ p: l.p, from: l.from, to: l.to, open: [l.start === 'dots', l.end === 'dots'], years: lifespan(l.p).replace(/^[A-Z]/, (c) => c.toLowerCase()), shared, why: '', records: [] })) }
}
/** The years a chain runs across. */
export const spanOf = (lives: Lived[]) => ({ first: Math.min(...lives.map((l) => l.from)), last: Math.max(...lives.map((l) => l.to)) })
/** Its cuts, with their whole addresses. A phone's parts count only when every one is there. */
function cutsOf(m: Raw, base: string): Moment['cuts'] {
  const all = (use: string): Cut[] => (m.cuts ?? []).filter((c) => c.use === use).map((c) => ({ at: c.at, w: c.w, h: c.h, sizes: c.sizes.map((s) => ({ w: s.w, src: base + s.src })) })), phone = all('phone')
  return { part: all('look')[0] ?? null, phone: phone.length && phone.length === m.phone?.length ? phone : null, small: all('small')[0] ?? null }
}
/** Oldest first, with only the people and pictures this family has. A picture that isn't in this build is left out, and the words stay. */
export function readMoments(f: Family, file: unknown, lives: Map<string, Life>, base = ''): Moment[] {
  const d = (file ?? {}) as { moments?: Raw[] }
  const all = [...f.people, ...f.beside], seen = new Set<string>()
  // A section's scans are kept apart from somebody's pictures. A moment about the people named in one can show it.
  const pics = new Map([...all.flatMap((p) => (p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])), ...all.flatMap((p) => p.pictures)].map((x) => [x.id, x] as const))
  const moments = (Array.isArray(d.moments) ? d.moments : []).flatMap((m): Moment[] => {
    if (!m?.id || seen.has(m.id) || !Number.isFinite(m.year) || !m.title || !m.text) return []
    seen.add(m.id)
    const told = tell(f, m, lives, pics), other = m.other ? tell(f, m.other, lives, pics) : null
    if (!told) return []
    const pic = allowed(looking(pics.get(m.picture ?? ''), m.look), m.show), cut: Pick<Raw, 'look' | 'phone' | 'mark'> = pic && !m.show && !pic.whole ? m : {}
    return [{ id: m.id, year: m.year, date: m.date || String(m.year), ...told, other, place: m.place ?? '', near: m.short?.place ?? m.place ?? '', brief: m.short?.from ?? m.source ?? '', people: [...new Set(m.people ?? [])].flatMap((id) => f.get(id) ?? []), pic, part: cut.look ?? null, phone: cut.phone ?? null, mark: (cut.look && cut.mark) ?? null, small: pic && !pic.whole ? m.small ?? null : null, cuts: cutsOf(m, base) }]
  })
  return moments.map((m, i) => [m, i] as const).sort(([a, i], [b, j]) => a.year - b.year || i - j).map(([m]) => m)
}

/** Kept for this visit, so coming back finds the page as long as it was and scrolls to the same spot. */
let had: { f: Family; base: string; got: Moment[] } | null = null
export const hadMoments = (f: Family, base: string | null) => (had && had.f === f && had.base === base ? had.got : null)
/** A view only has a folder when this file is in it, so one that doesn't come is a failure and never an empty list. A new release takes the old folder away, and
 *  the site opens itself again for that. */
export async function loadMoments(f: Family, base: string, lives: Map<string, Life>): Promise<Moment[]> {
  const r = await fetch(`${base}moments.json`)
  if (!r.ok) throw new Error(`The moments said ${r.status}`)
  const file = await r.json()
  if (!Array.isArray(file?.moments)) throw new Error('That isn’t the file of moments')
  const got = readMoments(f, file, lives, base)
  if (got.length) had = { f, base, got }
  return got
}

/** How far along a window has to sit, in percent, to have `middle` in its middle and stay on the page. */
const within = (middle: number, size: number) => (size >= 1 ? 50 : Math.round(Math.min(1, Math.max(0, (middle - size / 2) / (1 - size))) * 100))

/** How a picture is shown on a phone: the shape of its window, and which part of it is in the window. The whole one is a press away. */
export interface Frame { ratio: number; at: string; cut: { w: number; src: string }[] | null }
export function frameFor(x: Picture): Frame {
  const own = x.width / x.height, all = { ratio: own, at: '50% 50%', cut: null }
  if (x.whole) return all
  // A line of ink is too thin to read whole, so it's the cut of the person's own line.
  if (x.line && (own > 2 || own < 1)) return { ratio: x.line.shape ?? 2, at: '50% 50%', cut: x.line.wide }
  // A strip that isn't too thin is shown whole, so its last column isn't lost.
  if (own > 4.5) return { ratio: 3, at: `${x.zoom ? within(x.zoom[0] + x.zoom[2] / 2, 3 / own) : 0}% 50%`, cut: null }
  if (own > 2.6 || (x.max ?? x.width) < 500) return all
  // On a tall page, a marked block of rows gets a window about its own height, so rows about other people stay out.
  const block = own < 1 && x.zoom && x.zoom[3] >= 0.1 ? Math.min(2.4, own / (x.zoom[3] * 1.25)) : 0
  const ratio = x.kind === 'Photo' ? Math.max(own, 0.8) : Math.max(own, 1, block)
  if (ratio === own) return all
  const tall = own / ratio, middle = x.zoom ? x.zoom[1] + x.zoom[3] / 2 : x.kind === 'Photo' ? 0.36 : tall / 2
  return { ratio, at: `50% ${within(middle, tall)}%`, cut: null }
}
