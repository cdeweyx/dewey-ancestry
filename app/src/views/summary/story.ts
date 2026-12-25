import type { Family, Step as Kin } from '../../data/family.ts'
import type { Label, PictureKind } from '../../data/types.ts'

// The story as tools/site/story.mjs writes it. Every rule about what may be shown is settled there, so nothing here decides it.
export interface Cut { w: number; h: number; sizes: { w: number; src: string }[]; /** the widest it may be shown, in pixels */ max: number; /** the rows that are about somebody, as shares of this cut: left, top, width, height */ marks?: [number, number, number, number][]; /** the page this one is cut from, when that's what is shown */ page?: string }
export interface StoryPicture { id: string; own: [number, number, number]; kind: PictureKind; alt: string; title: string; wide: Cut; phone: Cut }
export interface Screen { kind: 'ink' | 'face' | 'place' | 'words'; hold?: boolean; pic?: StoryPicture; caption?: string; /** a second picture beside the first, each half as wide */ also?: { pic: StoryPicture; caption: string }; words: string; ink?: string[]; label?: Label; /** how we know, for whoever presses the label */ source?: string }
export interface Chapter { id: string; year: number; title: string; screens: Screen[]; /** who the line down to today starts with, when the story asks for one. Two people are two lines, and they meet on the way. */ line?: string | string[] }
export interface Story { format: 1; title: string; opening: string; cover: (StoryPicture & { caption?: string; /** somebody's looking out of it, so nothing may cover it */ faces?: boolean }) | null; chapters: Chapter[] }

const had = new Map<string, Promise<Story>>(), here = new Map<string, Story>()
/** The story once it's been fetched. Coming back to the view draws it at once, so the frame can put the page back where it was. */
export const storyHere = (base: string | null) => (base ? here.get(base) ?? null : null)
export function loadStory(base: string): Promise<Story> {
  let p = had.get(base)
  if (!p) {
    p = fetch(`${base}story.json`).then((r) => { if (!r.ok) throw new Error(`The story said ${r.status}`); return r.json() as Promise<Story> })
    had.set(base, p); p.then((s) => here.set(base, s), () => had.delete(base))
  }
  return p
}

/** One step of the presenting: the cover, a chapter's year, or one screen. A held screen keeps the picture before it. */
export type Step = { is: 'cover' } | { is: 'year'; chapter: Chapter } | { is: 'screen'; chapter: Chapter; screen: Screen; pic: StoryPicture | null; also?: Screen['also']; ink?: string[]; caption?: string }
export function stepsOf(s: Story): Step[] {
  return [{ is: 'cover' }, ...s.chapters.flatMap((chapter): Step[] => {
    let was: Screen | null = null
    return [{ is: 'year', chapter }, ...chapter.screens.map((screen): Step => {
      if (!screen.hold) was = screen
      return { is: 'screen', chapter, screen, pic: was?.pic ?? null, also: was?.also, ink: screen.ink ?? (screen.hold ? was?.ink : undefined), caption: was?.caption }
    })]
  })]
}

/** The lines that close a chapter, oldest first. Only a chapter whose story names somebody has one. */
export const linesOf = (f: Pick<Family, 'line'>, c: Pick<Chapter, 'line'>) => [c.line ?? []].flat().map((id) => f.line(id).toReversed())
/** Two lines up to where they meet, and the one line from there on. Null when they never do, or when one is only the end of the other. */
export function meetOf([a, b]: Kin[][]): { sides: [Kin[], Kin[]]; on: Kin[] } | null {
  if (!a || !b) return null
  const has = (l: Kin[], x: Kin) => l.some((y) => y.person.id === x.person.id), one = a.filter((x) => !has(b, x)), two = b.filter((x) => !has(a, x)), on = a.filter((x) => has(b, x))
  return one.length && two.length && on.length ? { sides: [one, two], on } : null
}
const RANK: Label[] = ['On record', 'In the family tree', 'Family story', 'Probably', "We don't know"]
export const least = (said: (Label | '')[]) => said.reduce<Label | ''>((a, b) => (b && (!a || RANK.indexOf(b) > RANK.indexOf(a)) ? b : a), '')
/** What's said about one step, from a parent to their child, when it isn't on record. */
export const doubtOf = (from: Kin, to: Kin): Label | '' => { const l = to.person.parents.find((q) => q.id === from.person.id)?.label; return l && l !== 'On record' ? l : '' }
/** What a chapter doubts about its own line when every step on it is on record. A step that isn't is drawn broken and says so itself, so nothing is said twice. */
export function surenessOf(line: Kin[], screens: Pick<Screen, 'label'>[]): Label | '' {
  const said = line.slice(1).some((x, i) => doubtOf(line[i], x)) ? '' : least(screens.flatMap((s) => s.label ?? []))
  return said === 'On record' ? '' : said
}

/** Whether anybody Find Someone has found is in a chapter: named in its words, or on its line down to today. */
export const hasAny = (c: Chapter, line: Kin[], lit: ReadonlySet<string>) => line.some((x) => lit.has(x.person.id)) || c.screens.some((s) => piecesOf(s.words).some((x) => typeof x !== 'string' && lit.has(x.id)))

/** Words cut into plain text and names that open a page. */
export const piecesOf = (t: string): (string | { name: string; id: string })[] =>
  t.split(/(\[[^\]]+\]\([^)\s]+\))/).filter(Boolean).map((x) => { const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x); return m ? { name: m[1], id: m[2] } : x })
