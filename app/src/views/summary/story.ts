import type { Family } from '../../data/family.ts'
import type { FilmStory } from './film.ts'

// The story as tools/site/story.mjs writes it: one step to a screen. Every rule about what may be shown is settled there.
export interface Size { w: number; src: string }
export interface Shot { id: string; alt: string; w: number; h: number; sizes: Size[] }
export interface Face { id: string; person: string; name: string; /** what has to stand beside this picture */ words?: string; sizes: Size[] }
export interface Step {
  kind: 'places' | 'names' | 'quote' | 'plain' | 'faces' | 'name and face' | 'photo'
  /** The largest words on the screen, and whose page each one opens. Places have the year somebody came or left. */
  big: { text: string; id: string | null; year?: string }[]
  /** Which of the three names these places lead to, by number */
  leads?: number[]
  faces?: Face[]; lines?: Shot[]; photo?: Shot & { caption: string; own: [number, number, number] }
  /** Where each of the three names starts, in words */
  places?: string[]
  bold: string; /** The largest words already say it, so it's only heard */ quiet?: true
  words: string; /** Where it comes from */ note: string; /** Why we aren't sure of it */ unsure?: string
  /** Which of the three names stand together, by number. Null when the step is about somebody else and they leave the page. */
  together: number[][] | null
  people: string[]
  /** Its own word in the address, and the number it had when an address was a number. A step that came later has none. */
  at: string; old?: number
}
export interface Story { format: 2; title: string; names: { name: string; id: string }[]; steps: Step[] }

export type Told = Story | FilmStory
const had = new Map<string, Promise<Told>>(), here = new Map<string, Told>()
/** The story once it's been fetched. Coming back to the view draws it at once, so the page is where it was. */
export const storyHere = (base: string | null) => (base ? here.get(base) ?? null : null)
export function loadStory(base: string): Promise<Told> {
  let p = had.get(base)
  if (!p) {
    p = fetch(`${base}story.json`).then((r) => { if (!r.ok) throw new Error(`The story said ${r.status}`); return r.json() as Promise<Told> })
    had.set(base, p); p.then((s) => here.set(base, s), () => had.delete(base))
  }
  return p
}

/** Which step an address opens: by its word, or by the number it once had. A year from the old Summary, or anything else that isn't a step, opens the first. */
export const stepAt = ([p]: string[], steps: Pick<Step, 'at' | 'old'>[]) => (p ? Math.max(0, steps.findIndex((s) => s.at === p || (s.old && String(s.old) === p))) : 0)
/** The address of a step. The first is the view's own. */
export const pathOf = (steps: Pick<Step, 'at'>[], i: number) => (i ? [steps[i].at] : [])

/** How the places of a step stand: apart from each other, down and west a place at a time, one on the ground of the other, or with an ocean between them. */
export const shapeOf = (s: Step) => (s.kind !== 'places' ? null : !s.big.some((b) => b.year) ? 'apart' : s.big.length > 2 ? 'west' : s.big[0].year ? 'ocean' : 'ground')
/** The last place each of the three families comes to before the names do. It's where that name will stand. */
export const endsOf = (steps: Step[]) => { const all: string[] = []; for (const s of steps) if (s.leads?.length === 1) all[s.leads[0]] = s.big[s.big.length - 1].text; return all }
/** The places waiting at the edges of a step: the ones still to come, and the ones a family has reached. What's across the ocean waits on the right, and what's here on the left. */
export function waitsOf(steps: Step[], i: number): { text: string; spot: 'top left' | 'left' | 'right' }[] {
  if (steps[i].kind !== 'places') return []
  const here = steps[i].big.map((b) => b.text), seen = new Set(steps.slice(0, i).flatMap((s) => (s.leads ? s.big.map((b) => b.text) : []))), later = steps.slice(i + 1).flatMap((s) => (s.leads ? s.big.map((b) => ({ text: b.text, spot: shapeOf(s) === 'ground' ? 'left' as const : 'right' as const })) : [])).filter((x) => seen.has(x.text) && !here.includes(x.text))
  const reached = endsOf(steps).flatMap((text, k) => (here.includes(text) || !seen.has(text) ? [] : [{ text, spot: k ? 'left' as const : 'top left' as const }]))
  return [...later, ...reached]
}

/** Where one of the three names stands: large, over a face, beside the photo, or waiting at the edge. */
export type Spot = 'open' | 'big' | 'beside' | 'over 0' | 'over 1' | 'top left' | 'top right' | 'left' | 'right'
/** Where each name stands on a step. They wait far from each other at the edges, a name whose story has been told waits higher up, and two that have come together wait together. */
export function spotsOf(f: Pick<Family, 'line'>, { names, steps }: Pick<Story, 'names' | 'steps'>, i: number): (Spot | null)[] {
  const s = steps[i], told = (n: number, by: number) => steps.slice(0, by).some((x) => x.big.some((b) => b.id === names[n].id) && !x.places)
  if (!s.together) return names.map(() => null)
  const last = [...steps.slice(0, i)].reverse().find((x) => x.together && !x.places && x.big.length)?.big[0].id
  return names.map(({ id }, n): Spot => {
    if (s.places) return 'open'
    if (s.kind === 'photo') return 'beside'
    if (s.kind === 'faces') { const k = (s.faces ?? []).findIndex((x) => f.line(id).some((y) => y.person.id === x.person)); if (k >= 0) return k ? 'over 1' : 'over 0' }
    else if (s.big.some((b) => b.id === id)) return 'big'
    if (s.kind === 'quote' && id === last) return 'top left'
    // A pair waits on the side it's about to join, so nobody's name crosses anybody else's on the way.
    const next = steps[i + 1]
    if (s.together!.find((g) => g.includes(n))!.length > 1) return next?.kind === 'faces' && f.line(id).some((y) => y.person.id === next.faces?.[0]?.person) ? 'left' : 'right'
    return told(n, i) ? 'top right' : n === names.length - 1 ? 'left' : 'right'
  })
}

/** Words cut into plain text and names that open a page. */
export const piecesOf = (t: string): (string | { name: string; id: string })[] =>
  t.split(/(\[[^\]]+\]\([^)\s]+\))/).filter(Boolean).map((x) => { const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(x); return m ? { name: m[1], id: m[2] } : x })
