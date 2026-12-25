/** The simpler views beside the map, in the order the switcher shows them. The map is the first one, and it's where everybody lands. */
export const VIEWS = [
  { id: 'tree', label: 'Tree' },
  { id: 'artifacts', label: 'Artifacts' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'places', label: 'Places' },
  { id: 'summary', label: 'Summary' },
] as const
export type ViewId = (typeof VIEWS)[number]['id']
export const MAP = 'Overview'
export const labelOf = (id: ViewId) => VIEWS.find((v) => v.id === id)!.label
