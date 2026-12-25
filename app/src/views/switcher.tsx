import { came, href, type Route } from '../route.ts'
import { isOn, shown } from './load.ts'
import { keyOf, labelOf, MAP, spotAt, wordsFor, type Spot } from './names.ts'

/** Where each place was left, and which was seen last, so switching back returns there. For this visit only. */
const left = new Map<string, { to: string; n: number }>()
let count = 0
const spotOf = (r: Route): Spot | null => (r.at === 'view' ? spotAt(r.view, r.path) : r.at === 'list' || r.at === 'everyone' ? null : spotAt('map'))
export const leftAt = (r: Route) => { const s = spotOf(r); if (s) left.set(keyOf(s), { to: href(r.at === 'view' ? { ...r, person: null } : r.at === 'home' ? { at: 'person', id: r.id } : r), n: ++count }) }
const startOf = (s: Spot) => (s.view === 'map' ? '#/' : `#/${keyOf(s)}`)
/** Of these places, the one seen last, as it was left. */
const lastOf = (all: readonly Spot[]) => all.map((s) => left.get(keyOf(s))).filter((x) => !!x).sort((a, b) => b.n - a.n)[0]?.to ?? startOf(all[0])

interface Props {
  route: Route; small: boolean; inert: boolean
  /** Somebody is typing in Find Someone, so on a phone the row makes room for the keyboard */
  finding: boolean
  /** The lit word was pressed: back to how the view opens */
  onStart(): void
}

/**
 * How you get from one view to another. A computer has the six names. A phone has one row at the bottom, the same
 * everywhere, and the two choices of the lit word at the top. Find Someone draws its own button beside them, since it grows out of it: ui/find.tsx. They're real links, so they can be copied or opened beside this one.
 */
export function Nav({ route, small, inert, finding, onStart }: Props) {
  const now = spotOf(route)
  if (!shown.length || route.at === 'list') return null // everybody's names are on a page of their own, with no word lit
  const link = (label: string, lit: boolean, to: string) => (
    <a key={label} href={to} aria-current={lit ? 'page' : undefined} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
      if (lit) { e.preventDefault(); onStart() } else came.pressing = to !== location.hash
    }}>{label}</a>
  )
  const words = wordsFor(isOn), word = now ? words.find((w) => w.two.some((s) => s.view === now.view)) : undefined
  // A computer has a name for every view, so there the choice is only for the two halves of one.
  const two = word?.two.length === 2 && (small || word.two.every((s) => s.view === now?.view)) ? word.two : null
  const pair = two && <nav class="pair" aria-label={word!.label} inert={inert || undefined}>{two.map((s) => { const lit = keyOf(s) === keyOf(now!); return link(s.label, lit, lit ? startOf(s) : lastOf([s])) })}</nav>
  if (!small) return (
    <>
      <nav class="views" aria-label="Views" inert={inert || undefined}>
        {([['map', MAP], ...shown.map((id) => [id, labelOf(id)])] as [Spot['view'], string][]).map(([id, label]) => {
          const halves = wordsFor(isOn).flatMap((w) => w.two).filter((s) => s.view === id), lit = id === now?.view
          return link(label, lit, lit ? startOf(now!) : lastOf(halves))
        })}
      </nav>
      {pair}
    </>
  )
  return (
    <>
      {pair}
      <div class="row" hidden={finding} inert={inert || undefined}>
        <nav aria-label="Views">{words.map((w) => link(w.label, w === word, w === word ? startOf(now!) : lastOf(w.two)))}</nav>
      </div>
    </>
  )
}
