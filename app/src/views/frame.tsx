import { Component, type ComponentChildren } from 'preact'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { nameFor, type Family } from '../data/family.ts'
import type { Person, Picture } from '../data/types.ts'
import type { Inset } from '../flight/types.ts'
import { came, go, href, type Route } from '../route.ts'
import { useFocusHere } from '../ui/bits.tsx'
import { PersonBody, PersonHead } from '../ui/person.tsx'
import { Sheet } from '../ui/sheet.tsx'
import { isOld, loadView, shown } from './load.ts'
import { labelOf, MAP, type ViewId } from './names.ts'
import type { View } from './view.ts'
import '../styles/views.css'

type At = Extract<Route, { at: 'view' }>

/** Where each view was left, so switching back returns there, and how far down each of its pages was. For this visit only. */
const places = new Map<ViewId | 'map', string>()
const depths = new Map<string, number>()
const bare = (r: At): At => ({ ...r, person: null })
export const leftAt = (r: Route) => {
  if (r.at === 'view') places.set(r.view, href(bare(r)))
  else if (r.at === 'above' || r.at === 'person') places.set('map', href(r))
}

/** One press from any view to any other. Real links, so they can be opened beside this one or copied. */
export function Switcher({ now }: { now: ViewId | 'map' }) {
  if (!shown.length) return null
  const all: [ViewId | 'map', string][] = [['map', MAP], ...shown.map((id): [ViewId, string] => [id, labelOf(id)])]
  return <nav class="views" aria-label="Views">{all.map(([id, label]) => {
    const to = id === now ? undefined : places.get(id) ?? (id === 'map' ? '#/' : `#/${id}`)
    return <a key={id} href={to ?? (id === 'map' ? '#/' : `#/${id}`)} aria-current={id === now ? 'page' : undefined}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; came.pressing = to !== undefined && to !== location.hash }}>{label}</a>
  })}</nav>
}

/** One view's mistake stays in that view. The switcher and everything else go on working. */
class Guard extends Component<{ children: ComponentChildren; onBad(): void }, { bad: boolean }> {
  state = { bad: false }
  componentDidCatch(e: unknown) { console.error('The view stopped:', e); this.setState({ bad: true }); this.props.onBad() }
  render() { return this.state.bad ? null : this.props.children }
}

interface Props {
  f: Family; route: At; under: Route | null; last: string | null; small: boolean; still: boolean; inert: boolean
  /** What Find Someone takes, and who matches in it */ room: { right: number; bottom: number }; lit: ReadonlySet<string> | null
  onPicture(list: Picture[], i: number): void
}

/** A view, the switcher over it, and one person's page over both. The map is put away meanwhile. */
export function Frame({ f, route, under, last, small, still, inert, room, lit, onPicture }: Props) {
  const id = route.view, here = href(bare(route)), box = useRef<HTMLDivElement>(null)
  const [got, setGot] = useState<{ id: ViewId; view: View } | null>(null)
  const [bad, setBad] = useState(false), [slow, setSlow] = useState(false)
  const view = got?.id === id ? got.view : null
  // The room an open page takes. It says so again on every resize, and only a new number draws the view again.
  const [page, setInset] = useState({ right: 0, bottom: 0 }), inset = useMemo(() => ({ right: Math.max(page.right, room.right), bottom: Math.max(page.bottom, room.bottom) }), [page, room])
  const takes = useCallback((i: Partial<Inset>) => setInset((was) => { const right = i.right ?? 0, bottom = i.bottom ?? 0; return was.right === right && was.bottom === bottom ? was : { right, bottom } }), [])

  useEffect(() => {
    let gone = false
    setBad(false); setSlow(false)
    const t = setTimeout(() => setSlow(true), 400) // a quick one never says that it's opening
    loadView(id).then((v) => { if (!gone) setGot({ id, view: v }) }, async (e) => {
      console.warn('The view did not open:', e)
      if (await isOld()) return location.reload()
      if (!gone) setBad(true)
    }).finally(() => clearTimeout(t))
    return () => { gone = true; clearTimeout(t) }
  }, [id])

  // Coming back to a view, by Back or by the switcher, finds it scrolled to where it was. A press inside it leaves the scrolling to the view.
  const at = useRef({ id: '' as string, here: '' })
  useLayoutEffect(() => {
    if (!view) return
    const fresh = at.current.id !== id, moved = at.current.here !== here
    at.current = { id, here }
    if (fresh || (moved && !came.byPress)) box.current!.scrollTop = depths.get(here) ?? 0
  }, [view, here])

  useEffect(() => { document.documentElement.classList.add('on-paper'); return () => document.documentElement.classList.remove('on-paper') }, [])
  // The view's title gets the focus when it opens, unless its address came with somebody's page. Closing a page gives it back to what opened it.
  const opened = useRef<View | null>(null), withPage = useRef(false)
  if (opened.current !== view) { opened.current = view; withPage.current = !!route.person }
  const heading = useFocusHere<HTMLHeadingElement>(view, !!view && !withPage.current)

  // A page that was opened from here closes with a step back. One that came with the address just closes.
  const close = () => { if (came.byPress && under?.at === 'view' && href(under) === here) history.back(); else go(bare(route), true) }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && route.person && !inert && !e.defaultPrevented) close() }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  const base = f.site.views?.[id], Now = view
  return (
    <main class="view" id="main" data-view={id} inert={inert || undefined}>
      <Switcher now={id} />
      <div class={`view-in v-${id}`} data-inset={`${inset.right} ${inset.bottom}`} ref={box} onScroll={(e) => { if (at.current.here === here) depths.set(here, e.currentTarget.scrollTop) }}>
        {Now && !bad && <Guard key={id} onBad={() => setBad(true)}>
          <Now f={f} path={route.path} setPath={(path, how = 'step') => go({ ...route, path }, how === 'replace')} person={route.person} last={last}
            openPerson={(p) => go({ ...route, person: p })} openPicture={onPicture} showOnMap={(p) => go({ at: 'person', id: p })} small={small} still={still} inset={inset} lit={lit}
            base={base ? new URL(base, document.baseURI).href : null} heading={heading} />
        </Guard>}
        {!Now && !bad && slow && <p class="view-say" role="status">Opening…</p>}
        {bad && <div class="view-say" role="alert"><p>{labelOf(id)} didn’t open.</p><button class="btn main" onClick={() => location.reload()}>Try again</button></div>}
      </div>
      <PersonOver f={f} id={route.person} small={small} onPicture={onPicture} onOpen={(p) => go({ ...route, person: p })} onClose={close} onInset={takes} />
    </main>
  )
}

/** The same page a person has on the map. It stays a moment after it's closed, so it can be seen leaving. */
function PersonOver({ f, id, small, onOpen, onClose, onPicture, onInset }: { f: Family; id: string | null; small: boolean; onOpen(id: string): void; onClose(): void; onPicture: Props['onPicture']; onInset(i: Partial<Inset>): void }) {
  const p = id ? f.get(id) : undefined
  const [leaving, setLeaving] = useState<Person | null>(null)
  const was = useRef<Person | undefined>(undefined)
  useLayoutEffect(() => {
    const old = was.current; was.current = p
    if (p || !old) return setLeaving(null)
    setLeaving(old); const t = setTimeout(() => setLeaving(null), 300); return () => clearTimeout(t)
  }, [p])
  const head = useFocusHere<HTMLHeadingElement>(p?.id, !!p)
  const page = p ?? leaving
  if (id && !p) return <div class="view-say" role="alert"><p>We can’t find that person. The link may be old.</p><button class="btn main" onClick={onClose}>Close</button></div>
  if (!page) return null
  return (
    <Sheet id={page.id} leaving={!p} small={small} label={nameFor(f, page)} closeText="Close and go back" onClose={onClose} onInset={onInset} head={<PersonHead f={f} p={page} heading={head} onPicture={onPicture} />}>
      <PersonBody f={f} p={page} onOpen={onOpen} onPicture={onPicture} onLand={f.site.parts.landing ? () => go({ at: 'home', id: page.id }) : null} />
    </Sheet>
  )
}
