import { useLayoutEffect, useRef } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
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

/** Whether there's anywhere to switch to. Without it, nothing about the map changes. */
export const switching = shown.length > 0
if (switching) document.documentElement.classList.add('framed')

/** Words on glass, with the lens under the lit one. The lens slides to another word, and only appears the first time. */
function Bar({ kind, solid = false, label, inert, children, lit }: { kind: string; /** nothing shows through it */ solid?: boolean; label: string; inert: boolean; lit: string; children: ComponentChildren }) {
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const b = bar.current!; let was = document.documentElement.hasAttribute('data-two-rows')
    const put = () => {
      // A phone's four words in large text: two rows of two when they're wider than the bar.
      if (kind === 'words') {
        b.classList.remove('is-two')
        const pad = parseFloat(getComputedStyle(b).paddingLeft) * 2, two = [...b.querySelectorAll('a')].reduce((n, a) => n + a.offsetWidth, 0) > b.clientWidth - pad + 1, root = document.documentElement
        b.classList.toggle('is-two', two)
        if (root.toggleAttribute('data-two-rows', two) !== was) { was = two; dispatchEvent(new Event('resize')) } // the map keeps room for the row
      }
      const on = b.querySelector<HTMLElement>('[aria-current]')
      b.toggleAttribute('data-unlit', !on)
      if (on) { b.style.setProperty('--x', `${on.offsetLeft}px`); b.style.setProperty('--y', `${on.offsetTop}px`); b.style.setProperty('--w', `${on.offsetWidth}px`) }
    }
    put(); const o = new ResizeObserver(() => requestAnimationFrame(() => b.isConnected && put())); o.observe(b); for (const a of b.querySelectorAll('a')) o.observe(a)
    const t = setTimeout(() => b.setAttribute('data-set', ''), 60)
    document.fonts?.ready.then(() => b.isConnected && put())
    return () => { o.disconnect(); clearTimeout(t) }
  }, [lit, solid])
  return <nav ref={bar} class={`dw dw-bar dw-glass ${kind}${solid ? ' is-read' : ''}`} aria-label={label} inert={inert || undefined}><i class="dw-lens" />{children}</nav>
}

interface Props {
  route: Route; small: boolean; inert: boolean
  /** The opening is still up: the ways between views are there, and the choices at the top come with the map */
  early: boolean
  /** A sheet is open on a phone: the choices dim with the page behind it */
  dim: boolean
  /** Somebody is typing in Find Someone, so on a phone the row makes room for the keyboard */
  finding: boolean
  /** A picture is open. On a phone held sideways it gets the whole screen */
  picture: boolean
  /** The lit word was pressed: back to how the view opens */
  onStart(): void
}

/**
 * How you get from one view to another. A computer has the six names along the bottom, and a phone has
 * one row at the bottom, the same everywhere, and the two choices of the lit word at the top right. They're real links, so they can
 * be copied or opened beside this one. They stay put while the page changes under them. Find Someone draws its own button beside them, since it grows out of it: ui/find.tsx.
 */
export function Nav({ route, small, inert, early, dim, finding, picture, onStart }: Props) {
  const now = spotOf(route)
  if (!switching || !now && route.at !== 'everyone') return null
  const link = (label: string, lit: boolean, to: string) => (
    <a key={label} href={to} aria-current={lit ? 'page' : undefined} onClick={(e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return
      if (lit) { e.preventDefault(); onStart() } else came.pressing = to !== location.hash
    }}>{label}</a>
  )
  const words = wordsFor(isOn), word = now && words.find((w) => w.two.some((s) => s.view === now?.view))
  // The Fan's lines run under the bar when somebody comes closer, so it's solid there.
  const solid = !!now && keyOf(now) === 'tree/fan'
  // A computer has a name for every view, so there the choice is only for the two halves of one, unless that view has its own.
  const two = !early && route.at !== 'home' && word?.two.length === 2 && now && (small || (!word.phone && word.two.every((s) => s.view === now?.view))) ? word.two : null
  const pair = two && <Bar key="pair" kind={`is-choice pair${dim ? ' is-dim' : ''}`} label={word!.label} lit={`${word!.label} ${keyOf(now!)}`} inert={inert || dim}>{two.map((s) => { const lit = keyOf(s) === keyOf(now!); return link(s.label, lit, lit ? startOf(s) : lastOf([s])) })}</Bar>
  if (!small) return (
    <>
      <Bar key="views" kind="views" solid={solid} label="Views" lit={now?.view ?? ''} inert={inert}>
        {([['map', MAP], ...shown.map((id) => [id, labelOf(id)])] as [Spot['view'], string][]).map(([id, label]) => {
          const halves = wordsFor(isOn).flatMap((w) => w.two).filter((s) => s.view === id), lit = id === now?.view
          return link(label, lit, lit ? startOf(now!) : lastOf(halves))
        })}
      </Bar>
      {pair}
    </>
  )
  return (
    <>
      {pair}
      <div class={`row${picture ? ' has-picture' : ''}`} hidden={finding}>
        <Bar kind="words" solid={solid} label="Views" lit={word?.label ?? ''} inert={inert}>{words.map((w) => link(w.label, w === word, w === word ? startOf(now!) : lastOf(w.two)))}</Bar>
      </div>
    </>
  )
}
