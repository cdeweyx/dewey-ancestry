import type { Family } from '../../data/family.ts'
import { kinWord, nameFor, underName } from '../../data/words.ts'
import type { Label, Person, Picture } from '../../data/types.ts'
import type { Cut, Part } from '../../ui/fit.ts'

/** The file made for this view: parts/views/timeline/moments.json in the data folder. */
interface Raw { id: string; year: number; title: string; text: string; label?: string | null; date?: string; people?: string[]; picture?: string | null; place?: string | null; source?: string; show?: string; /** its picture has a rule against cutting it, at any size */ whole?: boolean; /** the part of its picture the words are about, what a phone shows of it, one part or a few under each other, and the lines that matter, from the top */ look?: Part; phone?: Part[]; mark?: [number, number]; small?: Moment['small']; /** the parts above in files of their own, cut when the site was packed (tools/site/cuts.mjs) */ cuts?: (Cut & { use: 'look' | 'phone' | 'small' })[]; /** its source and its place in fewer words, for a phone */ short?: { from?: string; place?: string } }
/** The words in two pieces, so the label after them never starts a line alone: everything, and the last word. An initial stays with the name it belongs to. */
export function lastWord(words: string): [string, string] {
  const s = words.replace(/ (?=\p{Lu}\.)/gu, '\u00a0'), at = Math.max(s.lastIndexOf(' '), s.lastIndexOf('-')) + 1
  return [s.slice(0, at), s.slice(at)]
}
export interface Moment { id: string; year: number; title: string; text: string; label: Label | null; date: string; place: string; /** the place in fewer words, for a row */ near: string; /** what its picture is a picture of, in a few words */ brief: string; people: Person[]; /** who each of them is to Conor, in the same order */ says: string[]; pic: Picture | null; /** the part of it that's shown on a computer, and the parts on a phone */ part: Part | null; phone: Part[] | null; mark: [number, number] | null; /** where its small picture looks: left, top and height. `false` when it's too thin to cut */ small: [number, number, number] | false | null; /** those parts in files of their own */ cuts: { part: Cut | null; phone: Cut[] | null; small: Cut | null } }
const LABELS: Label[] = ['On record', 'Probably', 'Family story', "We don't know"]
/** How sure it is. "Probably" is said once: words that already say it need no label, and after a sentence that isn't in doubt it would read as if that one were. */
const label = (v: unknown, text: string) => { const l = LABELS.find((l) => l === String(v ?? '').replace('’', "'")) ?? null; return l === 'Probably' && /\bprobably\b/i.test(text) ? null : l }

/** What a moment may show. "words" means never a picture, whatever the file says. "strip" means only the cut strip, with no way from it to the
 *  whole page. A rule we don't know shows nothing. */
export function allowed(x: Picture | undefined, show: string | undefined): Picture | null {
  if (!x || (show && show !== 'strip')) return null
  if (!show) return x
  return x.width > x.height * 2.6 ? { ...x, url: null, line: null, zoom: null } : null
}
const looking = (x: Picture | undefined, look: Raw['look']): Picture | undefined => (x && !x.zoom && look ? { ...x, zoom: look } : x)
/** Its cuts, with their whole addresses. A phone's parts count only when every one is there. */
function cutsOf(m: Raw, base: string): Moment['cuts'] {
  const all = (use: string): Cut[] => (m.cuts ?? []).filter((c) => c.use === use).map((c) => ({ at: c.at, w: c.w, h: c.h, sizes: c.sizes.map((s) => ({ w: s.w, src: base + s.src })) })), phone = all('phone')
  return { part: all('look')[0] ?? null, phone: phone.length && phone.length === m.phone?.length ? phone : null, small: all('small')[0] ?? null }
}
/** Who somebody is to Conor, in the words Artifacts has beside a name. Two people in these stories with one name have their years too. With no name to go by, the relation is the name already. */
export function whoIs(f: Family, p: Person, shared: boolean): string {
  const is = kinWord(f, p)
  return !is || is === nameFor(f, p) ? '' : shared ? underName(f, p).map((x) => x.text).join(', ') : is
}
/** Oldest first, with only the people and pictures this family has. A picture that isn't in this build is left out, and the words stay. */
export function readMoments(f: Family, file: unknown, base = ''): Moment[] {
  const d = (file ?? {}) as { moments?: Raw[] }
  const all = [...f.people, ...f.beside], seen = new Set<string>()
  // A section's scans are kept apart from somebody's pictures. A moment about the people named in one can show it.
  const pics = new Map([...all.flatMap((p) => (p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])), ...all.flatMap((p) => p.pictures)].map((x) => [x.id, x] as const))
  const moments = (Array.isArray(d.moments) ? d.moments : []).flatMap((m): Moment[] => {
    if (!m?.id || seen.has(m.id) || !Number.isFinite(m.year) || !m.title || !m.text) return []
    seen.add(m.id)
    const found = allowed(looking(pics.get(m.picture ?? ''), m.look), m.show), pic = found && m.whole ? { ...found, whole: true, line: null, zoom: null } : found, cut: Pick<Raw, 'look' | 'phone' | 'mark'> = pic && !m.show && !pic.whole ? m : {}
    return [{ id: m.id, year: m.year, date: m.date || String(m.year), title: m.title, text: m.text, label: label(m.label, m.text), place: m.place ?? '', near: m.short?.place ?? m.place ?? '', brief: m.short?.from ?? m.source ?? '', people: [...new Set(m.people ?? [])].flatMap((id) => f.get(id) ?? []), says: [], pic, part: cut.look ?? null, phone: cut.phone ?? null, mark: (cut.look && cut.mark) ?? null, small: pic && !pic.whole ? m.small ?? null : null, cuts: cutsOf(m, base) }]
  })
  const names = [...new Set(moments.flatMap((m) => m.people))].map((p) => nameFor(f, p)), shared = new Set(names.filter((n, i) => names.indexOf(n) !== i))
  for (const m of moments) m.says = m.people.map((p) => whoIs(f, p, shared.has(nameFor(f, p))))
  return moments.map((m, i) => [m, i] as const).sort(([a, i], [b, j]) => a.year - b.year || i - j).map(([m]) => m)
}

/** Kept for this visit, so coming back finds the page as long as it was and scrolls to the same spot. */
let had: { f: Family; base: string; got: Moment[] } | null = null
export const hadMoments = (f: Family, base: string | null) => (had && had.f === f && had.base === base ? had.got : null)
/** A view only has a folder when this file is in it, so one that doesn't come is a failure and never an empty list. A new release takes the old folder away, and
 *  the site opens itself again for that. */
export async function loadMoments(f: Family, base: string): Promise<Moment[]> {
  const r = await fetch(`${base}moments.json`)
  if (!r.ok) throw new Error(`The moments said ${r.status}`)
  const file = await r.json()
  if (!Array.isArray(file?.moments)) throw new Error('That isn’t the file of moments')
  const got = readMoments(f, file, base)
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
