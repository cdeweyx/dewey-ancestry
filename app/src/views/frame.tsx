import { Component, type ComponentChildren } from 'preact'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import type { Person, Picture } from '../data/types.ts'
import type { Inset } from '../flight/types.ts'
import { came, closeTo, go, href, type Route } from '../route.ts'
import { useFocusHere } from '../ui/bits.tsx'
import { Page } from '../ui/page.tsx'
import { useEnds } from './ends.ts'
import { onceMore, renew } from '../news.ts'
import { loadView } from './load.ts'
import { labelOf, type ViewId } from './names.ts'
import type { MapLoan, Offer, View } from './view.ts'
import '../styles/views.css'

type At = Extract<Route, { at: 'view' }>

/** How far down each page of a view was. For this visit only. */
const depths = new Map<string, number>()
const bare = (r: At): At => ({ ...r, person: null, chapter: undefined })

const HANDS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
/** Scrolls a page to where it was, and the rest of the way as it fills. `coming` is true until it's there, so a stop on the way isn't taken for the place it was left at. */
function backTo(box: HTMLElement, y: number, coming: { current: boolean }) {
  let put = 0; const done = () => { coming.current = false; o.disconnect(); for (const k of HANDS) removeEventListener(k, done, true) }
  const on = () => { if (box.scrollTop > put + 2) return done(); box.scrollTop = y; put = box.scrollTop; if (put > y - 2) done() }
  const o = new ResizeObserver(on); coming.current = true; put = box.scrollTop; for (const k of HANDS) addEventListener(k, done, { capture: true, passive: true })
  on(); if (coming.current) for (const x of box.children) o.observe(x)
  return done
}

/** One view's mistake stays in that view. Everything else goes on working. */
class Guard extends Component<{ children: ComponentChildren; onBad(): void }, { bad: boolean }> {
  state = { bad: false }
  componentDidCatch(e: unknown) { console.error('The view stopped:', e); this.setState({ bad: true }); this.props.onBad() }
  render() { return this.state.bad ? null : this.props.children }
}

interface Props {
  f: Family; route: At; last: string | null; start: number; small: boolean; still: boolean; inert: boolean
  /** What Find Someone takes, and who matches in it */ room: { right: number; bottom: number }; lit: ReadonlySet<string> | null
  map: MapLoan
  onSheet(open: boolean): void
  onOffer(rows: Offer[] | null): void
  onPicture(list: Picture[], i: number): void
}

/** A view, and one person's page over it. The map is put away meanwhile. */
export function Frame({ f, route, last, start, small, still, inert, room, lit, map, onSheet, onOffer, onPicture }: Props) {
  const id = route.view, here = href(bare(route)), box = useRef<HTMLDivElement>(null)
  const [got, setGot] = useState<{ id: ViewId; view: View } | null>(null)
  const [bad, setBad] = useState(false), [slow, setSlow] = useState(false)
  const view = got?.id === id ? got.view : null
  // The room an open page takes. It says so again on every resize, and only a new number draws the view again.
  const [page, setInset] = useState({ right: 0, bottom: 0 }), inset = useMemo(() => ({ right: Math.max(page.right, room.right), bottom: Math.max(page.bottom, room.bottom) }), [page, room])
  const takes = useCallback((i: Partial<Inset>) => setInset((was) => { const right = i.right ?? 0, bottom = i.bottom ?? 0; return was.right === right && was.bottom === bottom ? was : { right, bottom } }), [])

  const [tryNo, setTry] = useState(0), again = useRef<HTMLButtonElement>(null); useEffect(() => { if (bad && tryNo) again.current?.focus() }, [bad]) // whoever just pressed it is still on it
  useEffect(() => {
    let gone = false
    setBad(false); setSlow(tryNo > 0)
    const t = setTimeout(() => setSlow(true), 400) // a quick one never says that it's opening
    ;(tryNo ? onceMore(() => loadView(id)) : loadView(id)).then((v) => { if (!gone) setGot({ id, view: v }) }, async (e) => {
      console.warn('The view did not open:', e)
      if (await renew()) return
      if (!gone) setBad(true)
    }).finally(() => clearTimeout(t))
    return () => { gone = true; clearTimeout(t) }
  }, [id, tryNo])

  // Coming back to a view, by Back or by the switcher, finds it scrolled to where it was. A press inside it leaves the scrolling to the view.
  // Some pages are still empty at this moment, or shorter than they'll be: Artifacts is measured first, and Places waits for its files. So it goes as far down as there's page, and the rest of the
  // way as the page fills, until it's there. Anybody who touches, turns the wheel or presses a key meanwhile is left alone, and so is a view that puts itself somewhere, like the Story (summary/film.tsx).
  const at = useRef({ id: '' as string, here: '' }), coming = useRef(false)
  useLayoutEffect(() => {
    if (!view) return
    const fresh = at.current.id !== id, moved = at.current.here !== here
    at.current = { id, here }
    if (fresh || (moved && !came.byPress)) return backTo(box.current!, depths.get(here) ?? 0, coming)
  }, [view, here])

  // The lit word was pressed: back to the top. The view does the rest of its going back itself.
  const began = useRef(start)
  useEffect(() => { if (began.current === start) return; began.current = start; box.current!.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' }) }, [start])

  // The page changes under the bar, which holds still.
  useLayoutEffect(() => { if (view) box.current!.animate([{ opacity: 0 }, { opacity: 1 }], { duration: still ? 150 : 260, easing: 'ease-out' }) }, [view])
  // The fade over the end of a long page goes away at the end, so the last line can be read.
  const ending = useEnds(box, [view, here])

  useEffect(() => { document.documentElement.classList.add('on-paper'); return () => document.documentElement.classList.remove('on-paper') }, [])
  // The view's title gets the focus when it opens, unless its address came with somebody's page. Closing a page gives it back to what opened it.
  const opened = useRef<View | null>(null), withPage = useRef(false)
  if (opened.current !== view) { opened.current = view; withPage.current = !!route.person }
  const heading = useFocusHere<HTMLHeadingElement>(view, !!view && !withPage.current)

  const close = () => closeTo(bare(route)), shutChapter = () => closeTo({ ...route, chapter: undefined })
  // Somewhere else in the view with that page closed, as one press. Its own step goes away first, so Back never opens it again.
  const leave = (path: string[], replace: boolean) => { const on = () => go({ ...bare(route), path }, replace); if (route.person) closeTo(bare(route), on); else on() }
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && route.person && !inert && !e.defaultPrevented) { if (route.chapter) shutChapter(); else close() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })

  useEffect(() => () => onSheet(false), [id]) // a view that's left with its sheet open takes it along

  const base = f.site.views?.[id], Now = view
  return (
    <main class="view dw dw-wall" id="main" data-view={id} inert={inert || undefined}>
      <div class={`view-in v-${id}`} data-inset={`${inset.right} ${inset.bottom}`} ref={box} inert={(small && !!route.person && !!f.get(route.person)) || undefined} onScroll={(e) => { ending(); if (at.current.here === here && !coming.current) depths.set(here, e.currentTarget.scrollTop) }}>
        {Now && !bad && <Guard key={id} onBad={() => setBad(true)}>
          <Now f={f} path={route.path} setPath={(path, how = 'step', who) => (how === 'close' ? closeTo({ ...route, path, chapter: undefined }) : who === null ? leave(path, how === 'replace') : go({ ...route, path }, how === 'replace'))} person={route.person} last={last}
            openPerson={(p) => go({ ...route, person: p, chapter: undefined })} openPicture={onPicture} showOnMap={(p) => go({ at: 'person', id: p, ...(small ? { map: true as const } : {}) })} start={start} small={small} still={still} inset={inset} lit={lit} map={map} setSheet={onSheet} offer={onOffer}
            base={base ? new URL(base, document.baseURI).href : null} heading={heading} />
        </Guard>}
        {!Now && !bad && slow && <p class="view-say" role="status">Opening…</p>}
        {bad && <div class="view-say" role="alert"><p>{labelOf(id)} didn’t open.</p><button class="btn main" ref={again} onClick={() => setTry(tryNo + 1)}>Try Again</button></div>}
      </div>
      <PersonOver f={f} id={route.person} from={route.path.at(-1)} small={small} onPicture={onPicture} onOpen={(p) => go({ ...route, person: p, chapter: undefined })} chapter={route.chapter} onChapter={(c) => (c ? go({ ...route, chapter: c }) : shutChapter())} onClose={close} onInset={takes} />
    </main>
  )
}

/** The same page a person has on the map. It stays a moment after it's closed, so it can be seen leaving. */
function PersonOver({ f, id, from, chapter, small, onOpen, onClose, onChapter, onPicture, onInset }: { f: Family; id: string | null; /** The picture that's open under it, by the address */ from?: string; chapter?: string; small: boolean; onOpen(id: string): void; onClose(): void; onChapter(slug: string | null): void; onPicture: Props['onPicture']; onInset(i: Partial<Inset>): void }) {
  const p = id ? f.get(id) : undefined
  const [leaving, setLeaving] = useState<Person | null>(null)
  const was = useRef<Person | undefined>(undefined)
  useLayoutEffect(() => {
    const old = was.current; was.current = p
    if (p || !old) return setLeaving(null)
    setLeaving(old); const t = setTimeout(() => setLeaving(null), 300); return () => clearTimeout(t)
  }, [p])
  const page = p ?? leaving
  if (id && !p) return <div class="view-say" role="alert"><p>We can’t find that person.</p><button class="btn main" data-close onClick={onClose}>Close</button></div>
  if (!page) return null
  return <Page f={f} p={page} from={from} chapter={chapter} leaving={!p} small={small} closeText="Close" onClose={onClose} onChapter={onChapter} onInset={onInset} onOpen={onOpen} onPicture={onPicture} onLand={f.site.parts.landing ? () => go({ at: 'home', id: page.id }) : null} />
}
