import { cap, type Family } from '../../data/family.ts'
import type { Label, Person, Picture } from '../../data/types.ts'
import { chain, type Life, type Link } from './lives.ts'

/** The file made for this view: parts/views/timeline/moments.json in the data folder. */
interface Raw { id: string; year: number; date?: string; title: string; text: string; people?: string[]; label?: string; picture?: string | null; place?: string | null; chain?: string; source?: string; show?: string }
export interface Moment { id: string; year: number; date: string; title: string; text: string; place: string; /** what its picture is a picture of */ from: string; people: Person[]; label: Label | null; pic: Picture | null; /** the overlapping lives that stand where its picture would be */ chain: Link[] | null }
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
/** Oldest first, with only the people and pictures this family has. A picture that isn't in this build is left out, and the words stay. */
export function readMoments(f: Family, file: unknown, lives: Map<string, Life>): Moment[] {
  const d = (file ?? {}) as { moments?: Raw[] }
  const all = [...f.people, ...f.beside], seen = new Set<string>()
  // A section's scans are kept apart from somebody's pictures. A moment about the people named in one can show it.
  const pics = new Map([...all.flatMap((p) => (p.sections ?? []).flatMap((s) => [...s.named.flatMap((n) => n.scan ?? []), ...(s.census?.pages ?? [])])), ...all.flatMap((p) => p.pictures)].map((x) => [x.id, x] as const))
  const moments = (Array.isArray(d.moments) ? d.moments : []).flatMap((m): Moment[] => {
    if (!m?.id || seen.has(m.id) || !Number.isFinite(m.year) || !m.title || !m.text) return []
    seen.add(m.id)
    // "chain" says how sure every parent link in it has to be. Who's in it, how many and how far back come from the family file.
    const links = m.chain && label(m.chain) ? chain(f, lives, label(m.chain)!) : null
    if (m.chain && (!links || links.length < 3)) return []
    const fill = (t: string) => (links ? t.replaceAll('{Lives}', cap(number(links.length))).replaceAll('{lives}', number(links.length)).replaceAll('{year}', String(links[links.length - 1].life.from)) : t)
    return [{ id: m.id, year: m.year, date: m.date || String(m.year), title: fill(m.title), text: fill(m.text), place: m.place ?? '', from: m.source ?? '', chain: links, people: [...new Set(m.people ?? [])].flatMap((id) => f.get(id) ?? []), label: label(m.label), pic: allowed(pics.get(m.picture ?? ''), m.show) }]
  })
  return moments.map((m, i) => [m, i] as const).sort(([a, i], [b, j]) => a.year - b.year || i - j).map(([m]) => m)
}

/** Kept for this visit, so coming back finds the page as long as it was and scrolls to the same spot. */
let had: { f: Family; base: string; got: Moment[] } | null = null
export const hadMoments = (f: Family, base: string | null) => (had && had.f === f && had.base === base ? had.got : null)
export async function loadMoments(f: Family, base: string, lives: Map<string, Life>): Promise<Moment[]> {
  const r = await fetch(`${base}moments.json`)
  if (!r.ok && r.status !== 404) throw new Error(`moments ${r.status}`)
  const got = readMoments(f, r.ok ? await r.json() : null, lives)
  had = { f, base, got }
  return got
}

/** How a picture is shown: the shape of its window, and which part of it is in the window. The whole one is a press away. */
export interface Frame { how: 'strip' | 'wide' | 'small'; ratio: number; at: string; cut: { w: number; src: string }[] | null }
export function frameFor(x: Picture, small: boolean): Frame {
  const own = x.width / x.height, all = { ratio: own, at: '50% 50%', cut: null }, most = x.max ?? x.width
  if (x.whole) return { how: most < 500 ? 'small' : own > 2.6 ? 'strip' : 'wide', ...all }
  // On a phone a line of ink is too thin to read whole, so it's the cut of the person's own line.
  if (small && x.line && (own > 2 || own < 1)) return { how: 'wide', ratio: 2, at: '50% 50%', cut: x.line.wide }
  if (small && own > 3) return { how: 'wide', ratio: 3, at: '0% 50%', cut: null }
  if (own > 2.6) return { how: 'strip', ...all }
  // When the family's part is a narrow piece of a big page, it's that piece, unless the cut is too soft at this size. A page of print keeps its whole lines.
  if (!small && x.line && x.zoom && x.zoom[2] <= 0.6 && (x.line.wide.at(-1)?.w ?? 0) >= 700) return { how: 'wide', ratio: 2, at: '50% 50%', cut: x.line.wide }
  if (most < 500) return { how: 'small', ...all }
  const ratio = x.kind === 'Photo' ? Math.max(own, small ? 0.8 : 1) : Math.max(own, small ? 1 : 1.35)
  if (ratio === own) return { how: 'wide', ...all }
  const tall = own / ratio, middle = x.zoom ? x.zoom[1] + x.zoom[3] / 2 : x.kind === 'Photo' ? 0.36 : tall / 2
  return { how: 'wide', ratio, at: `50% ${Math.round(Math.min(1, Math.max(0, (middle - tall / 2) / (1 - tall))) * 100)}%`, cut: null }
}
