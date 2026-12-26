/** The simpler views beside the map, in the order a computer's switcher shows them. The map is the first one, and it's where everybody lands. */
export const VIEWS = [
  { id: 'tree', label: 'Tree' },
  { id: 'artifacts', label: 'Artifacts' },
  { id: 'places', label: 'Places' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'summary', label: 'Story' }, // it was called Summary, and its address and its code still are
] as const
export type ViewId = (typeof VIEWS)[number]['id']
export const MAP = 'Overview'
export const labelOf = (id: ViewId) => VIEWS.find((v) => v.id === id)!.label

/** One place to go: the map, a view, or a second half of a view that has its own name in the address (#/tree/fan). */
export interface Spot { view: ViewId | 'map'; part?: string; label: string }
/** A phone has room for four words. Each holds two of the same places a computer has, so an address means the same on both. */
export const WORDS: readonly { label: string; two: readonly [Spot, Spot]; phone?: true }[] = [
  { label: 'Map', two: [{ view: 'map', label: 'Family' }, { view: 'places', label: 'Places' }] },
  { label: 'Tree', two: [{ view: 'tree', label: 'Tree' }, { view: 'tree', part: 'fan', label: 'Fan' }] },
  { label: 'Artifacts', two: [{ view: 'artifacts', label: 'Photos' }, { view: 'artifacts', part: 'records', label: 'Records' }], phone: true }, // on a computer that view draws three choices of its own
  { label: 'Story', two: [{ view: 'summary', label: 'Story' }, { view: 'timeline', label: 'Timeline' }] },
]
export const keyOf = (s: { view: string; part?: string }) => (s.part ? `${s.view}/${s.part}` : s.view)
const SPOTS = WORDS.flatMap((w) => w.two)
/** Which of those places an address is in. */
export const spotAt = (view: ViewId | 'map', path: readonly string[] = []): Spot => SPOTS.find((s) => s.view === view && s.part && s.part === path[0]) ?? SPOTS.find((s) => s.view === view && !s.part)!

/** What there is to switch to, given what's ready. A word needs one of its two, and shows the choice only when it has both. */
export const wordsFor = (on: (s: Spot) => boolean) => WORDS.map((w) => ({ ...w, two: w.two.filter(on) as readonly Spot[] })).filter((w) => w.two.length)
