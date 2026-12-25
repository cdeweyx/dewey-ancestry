import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from './data/family.ts'
import { callThem, nearestOnMap, stopAt } from './data/family.ts'
import type { Person, Picture } from './data/types.ts'
import { createPlainFlight } from './flight/plain.ts'
import type { CreateFlight, Flight, FlightView, Inset } from './flight/types.ts'
import type { LandStep } from './landing.ts'
import { loadLanding } from './landing.ts'
import { came, go, useRoute } from './route.ts'
import { useSettings, useSmall, useTall } from './settings.ts'
import { faceOf, useFocusHere } from './ui/bits.tsx'
import { Finder } from './ui/finder.tsx'
import { Ground } from './ui/ground.tsx'
import { Icon } from './ui/icons.tsx'
import { ListView } from './ui/list.tsx'
import { Menu } from './ui/menu.tsx'
import { PersonBody, PersonHead } from './ui/person.tsx'
import { Sheet } from './ui/sheet.tsx'
import { Show } from './ui/show.tsx'
import { Viewer } from './ui/viewer.tsx'
import { YearBar } from './ui/yearbar.tsx'

type Over = null | { is: 'find' } | { is: 'menu' } | { is: 'picture'; list: Picture[]; i: number }
type FlightState = 'loading' | 'ok' | 'bad'

export function App({ f }: { f: Family }) {
  const route = useRoute()
  const small = useSmall()
  const tall = useTall()
  const [s, set] = useSettings()
  const [over, setOverNow] = useState<Over>(null)
  const [started, setStarted] = useState(route.at !== 'above')
  const [state, setState] = useState<FlightState>('loading')
  const [part, setPart] = useState(0)
  const [slow, setSlow] = useState(false)
  const [tryNo, setTry] = useState(0)
  const [view, setView] = useState<FlightView>({ year: 2026, atHome: true })
  const [landed, setLanded] = useState(false)
  const [learn, setLearn] = useState(s.learned ? 3 : 0)
  const [showAt, setShowAt] = useState<number | null>(null)
  const [groundPart, setGroundPart] = useState<LandStep | undefined>()
  // Whose ground is on screen. It stays up a moment after you leave, as the cover while the flight wakes up behind it.
  const [down, setDown] = useState<string | null>(null)
  const [out, setOut] = useState(false)
  const [rise, setRise] = useState(false)
  const risen = useRef(() => {})
  const waking = useRef<Promise<unknown>>(Promise.resolve())
  const arriving = useRef<Promise<unknown>>(Promise.resolve())
  const groundInset = useRef<Inset | null>(null)
  const yearOf = useRef<{ year: number; until: number } | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const labels = useRef<HTMLDivElement>(null)
  const flight = useRef<Flight | null>(null)
  const insets = useRef<Partial<Inset>>({})
  const live = useRef({ route, showAt })
  live.current = { route, showAt }
  // The page you came down from, when it's the step just before this one. Going back up is then a step back, and not one more step.
  const before = useRef<string | null>(null)
  const last = useRef(route)
  if (last.current !== route) { before.current = route.at === 'home' && last.current.at === 'person' && last.current.id === route.id && came.byPress ? route.id : null; last.current = route }
  const list = route.at === 'list'
  const showing = showAt !== null
  const person = route.at === 'person' || route.at === 'home' ? f.get(route.id) : undefined

  // Anything that opens over the page closes with the browser's Back, which is what a thumb reaches for on a phone.
  const setOver = useCallback((o: Over) => {
    if (o && !history.state?.over) history.pushState({ over: true }, '')
    else if (!o && history.state?.over) { history.back(); return }
    setOverNow(o)
  }, [])
  useEffect(() => { const back = () => { if (!history.state?.over) setOverNow(null) }; addEventListener('popstate', back); return () => removeEventListener('popstate', back) }, [])
  const leaveOver = (then: () => void) => { if (history.state?.over) { history.replaceState(null, ''); } setOverNow(null); then() }

  // ---- the flight
  const tellInset = useCallback(() => {
    const base = document.documentElement.clientWidth <= 760 && innerHeight > innerWidth ? { top: 76, right: 80, bottom: 92, left: 0 } : { top: 76, right: 0, bottom: 104, left: 0 }
    if (document.querySelector('.hint')) base.bottom += 76 // nobody stands behind the tip
    if (groundInset.current) return flight.current?.setInset(groundInset.current)
    const i = insets.current
    flight.current?.setInset(live.current.showAt !== null ? { top: 30, right: 0, bottom: bandHeight() + 16, left: 0 } : { top: base.top, right: Math.max(base.right, i.right ?? 0), bottom: Math.max(base.bottom, i.bottom ?? 0), left: 0 })
  }, [])
  useEffect(tellInset, [learn, started, person?.id, state])
  useEffect(() => { addEventListener('resize', tellInset); return () => removeEventListener('resize', tellInset) }, [])
  useEffect(() => {
    if (list && !flight.current) return // the list never waits for the maps, or loads them
    if (flight.current) return
    let gone = false
    setState('loading'); setSlow(false); setPart(0)
    const t = setTimeout(() => setSlow(true), 7000)
    const url = f.site.parts.flight
    const start = async () => {
      let create: CreateFlight = createPlainFlight
      if (url && !new URLSearchParams(location.search).has('plain')) create = (await import(/* @vite-ignore */ new URL(url, document.baseURI).href)).createFlight
      const fl = await create({
        canvas: canvas.current!, labels: labels.current!, family: f.site, base: url ? new URL(url.replace(/[^/]*$/, ''), document.baseURI).href : '',
        photo: (id) => {
          const p = f.get(id), pic = p && faceOf(p), face = pic?.face
          if (!face) return null
          const x = face[Math.min(1, face.length - 1)], src = new URL(x.src, document.baseURI).href
          return pic.max && x.w < 300 ? { src, max: Math.round(x.w / 4.6) } : src // a small print stays small enough to be sharp
        },
        record: (id) => { const r = f.site.records?.[id]; return r ? { ...r, src: new URL(r.src, document.baseURI).href } : null },
        quality: small ? 'light' : 'full', reduced: s.still, onProgress: setPart,
      })
      if (gone) return fl.destroy()
      flight.current = fl
      // Waking up behind the ground, the flight passes through other years on its way back. The plate keeps the person's.
      fl.on('view', (v) => { const keep = yearOf.current; if (keep && live.current.route.at !== 'above' && Date.now() < keep.until) v = { ...v, year: keep.year }; setView(v.atHome ? { ...v, year: 2026 } : v) })
      fl.on('press', ({ id }) => { if (live.current.showAt !== null) return; if (id) go({ at: 'person', id }); else if (live.current.route.at === 'person') go({ at: 'above' }) })
      fl.on('leave', () => { if (live.current.showAt === null && live.current.route.at === 'person' && !history.state?.over) go({ at: 'above' }) })
      fl.on('lost', () => { fl.destroy(); flight.current = null; setState('bad') })
      tellInset(); setState('ok')
    }
    start().catch((e) => { console.warn('The flight did not start:', e); if (!gone) setState('bad') }).finally(() => clearTimeout(t))
    return () => { gone = true; clearTimeout(t) }
  }, [tryNo, list])
  useEffect(() => { flight.current?.setReduced(s.still) }, [s.still, state])
  useEffect(() => {
    const tell = () => { flight.current?.setActive(!document.hidden && !list && !landed, { unload: landed && small }) }
    tell(); document.addEventListener('visibilitychange', tell); return () => document.removeEventListener('visibilitychange', tell)
  }, [list, landed, state])

  const land = person && f.site.parts.landing ? f.site.landings[person.id] : undefined
  const ground = route.at === 'home' && land ? person!.id : null
  useEffect(() => { if (land) loadLanding(f.site.parts.landing!).catch(() => {}) }, [!!land])
  useEffect(() => {
    if (ground) { setDown(ground); setOut(false); setRise(false); waking.current = Promise.resolve(); if (!yearOf.current || Date.now() > yearOf.current.until) yearOf.current = view.atHome ? null : { year: view.year, until: Infinity }; return }
    if (!down) return
    if (list) { groundInset.current = null; yearOf.current = null; setLanded(false); return setDown(null) }
    // Back to the same person: the ground climbs to the view the flight left off at. Anywhere else, it just fades.
    const same = route.at === 'person' && person?.id === down
    let here = true, t = 0
    setRise(same)
    const up = same ? new Promise<void>((ok) => { risen.current = ok; setTimeout(ok, 9000) }) : Promise.resolve()
    waking.current = up.then(() => {
      if (!here) return
      groundInset.current = null; setLanded(false); setRise(false)
      yearOf.current = same && yearOf.current ? { ...yearOf.current, until: Date.now() + 4000 } : null
      const awake = Promise.race([Promise.resolve(flight.current?.setActive(!document.hidden)), new Promise((ok) => setTimeout(ok, 5000))])
      awake.then(() => { if (!here) return; setOut(true); t = window.setTimeout(() => { setDown(null); setOut(false) }, 750) })
      return awake
    })
    return () => { here = false; clearTimeout(t) }
  }, [ground, list])
  /** Every move waits for the flight to be awake. */
  const fly = (go: (f: Flight) => unknown) => waking.current.then(() => { if (flight.current) return go(flight.current) })

  /** Down over the exact town the landing opens on, and still sinking when it's done. */
  const goLow = (id: string, instant = false) => loadLanding(f.site.parts.landing!).then((L) => fly((x) => { tellInset(); return x.goTo(id, { instant, low: true, place: L.town(id) ?? f.site.landings[id]?.at ?? undefined }) })).catch(() => {}) // the ground says so itself if it can't open
  /** The flight's canvas, for the ground to carry on from. Only when it's really down there. */
  const join = () => { const x = (globalThis as any).__flight; return state === 'ok' && flight.current && canvas.current && x?.cam?.d < 5.6 ? { canvas: canvas.current, flight: x } : null }

  /** Somebody who isn't on the map stands with the closest person who is, and the label names them both. */
  const toPerson = (x: Flight, p: Person, instant = false) => {
    const at = nearestOnMap(f, p)
    if (!at) return x.home({ instant })
    const rel = f.relation(p)
    return x.goTo(at.id, { instant, place: stopAt(at), ...(at.id === p.id ? {} : { also: `with ${callThem(p)}, ${rel.charAt(0).toLowerCase()}${rel.slice(1)}` }) })
  }

  const first = useRef(true)
  useEffect(() => {
    if (state !== 'ok' || list || showing) return
    const instant = first.current; first.current = false
    if (person) {
      const id = person.id
      if (ground) arriving.current = goLow(id, instant)
      else fly((x) => { tellInset(); return toPerson(x, person, instant) })
      if (!started) setStarted(true)
    } else if (instant) fly((x) => x.home({ instant: true }))
    else fly((x) => x.select(null))
  }, [route.at, person?.id, state])
  useEffect(() => { document.title = person ? `${callThem(person)}, ${f.site.title}` : list ? `Everyone, ${f.site.title}` : f.site.title }, [person?.id, list])

  const open = (id: string) => go({ at: 'person', id })
  const home = () => { fly((x) => x.home()); if (route.at !== 'above') go({ at: 'above' }) }
  const picture = (l: Picture[], i: number) => setOver({ is: 'picture', list: l, i })
  const begin = () => { setStarted(true); if (state === 'ok') canvas.current?.focus({ preventScroll: true }) }

  // ---- learning to fly: each hint goes away once you've done it
  const from = useRef<number | null>(null)
  useEffect(() => {
    if (!started || learn > 2 || showing || state !== 'ok') return
    if (learn === 0) { if (from.current === null) from.current = view.year; else if (from.current - view.year > 60) setLearn(1) }
    if (learn === 1 && route.at === 'person') setLearn(2)
    if (learn === 2 && route.at === 'above') { setLearn(3); set({ learned: true }) }
  }, [view.year, route.at, learn, started, state])

  // ---- the showing
  const steps = f.site.show
  const after = (go: () => void) => setTimeout(go, 60) // once the new address has taken effect, and the flight has begun to wake
  const showStep = (i: number) => {
    setShowAt(i); setStarted(true); setOverNow(null)
    const to = steps[i].go
    if (to.to === 'home') { go({ at: 'above' }); after(() => fly((x) => x.home())) }
    else if (to.to === 'year') { go({ at: 'above' }); after(() => fly((x) => x.goYear(to.year))) }
    else if (to.to === 'person') { go({ at: 'person', id: to.id }); after(() => fly((x) => toPerson(x, f.get(to.id)!))) }
    else if (to.to === 'land') { const there = live.current.route.at === 'home'; setGroundPart(to.part ?? 'land'); go({ at: 'home', id: to.id }); if (!there) arriving.current = goLow(to.id) }
    else { go({ at: 'person', id: to.id }); const l = f.get(to.id)!.pictures.map((x) => (to.zoom && x.id === to.picture ? { ...x, zoom: to.zoom, reads: '' } : x)); setOverNow({ is: 'picture', list: l, i: Math.max(0, l.findIndex((x) => x.id === to.picture)) }) }
  }
  const startShow = () => leaveOver(() => {
    document.documentElement.requestFullscreen?.().catch(() => {})
    if (f.site.parts.landing && steps.some((x) => x.go.to === 'land')) loadLanding(f.site.parts.landing).catch(() => {})
    showStep(0)
  })
  const endShow = () => { setShowAt(null); setGroundPart(undefined); setOverNow(null); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); go({ at: 'above' }); after(() => fly((x) => x.home())) }
  useEffect(() => { document.documentElement.dataset.show = String(showing); flight.current?.setNames?.(showing); tellInset() }, [showing, state])

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (over || showing || e.defaultPrevented) return
      const typing = (e.target as HTMLElement).closest?.('input,textarea,select')
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === '/' && !list) { e.preventDefault(); setOver({ is: 'find' }) }
      else if (e.key === 'Escape' && route.at === 'person') go({ at: 'above' })
      else if (e.key === 'Escape' && route.at === 'list' && route.id) go({ at: 'list', id: null })
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [over, showing, route])

  const head = useFocusHere<HTMLHeadingElement>(person?.id, !!person && route.at === 'person' && !showing)
  const upright = tall
  const covered = over?.is === 'picture' || list
  const say = useMemo(() => (person && !list ? `${callThem(person)}. ${f.relation(person)}` : ''), [person, list])

  return (
    <>
      <a class="skip" href="#/list">Read the family as a list</a>
      <div data-state={state} class={`sky${covered ? ' covered' : ''}${!started && !list ? ' behind' : ''}`} inert={covered || undefined}>
        <canvas key={tryNo} ref={canvas} class="flight" tabIndex={0} role="application" aria-label={`${f.site.title} from above. Arrow keys fly, plus and minus go closer and farther. There’s also a list of everyone.`} />
        <div ref={labels} class="flight-labels" aria-hidden="true" />
      </div>
      <p class="sr" role="status">{say}</p>

      {!list && !started && <Opening f={f} state={state} part={part} slow={slow} onStart={begin} onFind={() => { setStarted(true); setOver({ is: 'find' }) }} onList={() => go({ at: 'list', id: null })} onRetry={() => setTry(tryNo + 1)} />}

      {!list && started && <main class={`hud${person && !showing && route.at === "person" ? " with-person" : ""}`} id="main" inert={!!over || undefined}>
        {(ground ?? down) && f.get(ground ?? down) && <Ground key={ground ?? down} f={f} p={f.get(ground ?? down)!} still={s.still} small={small} part={showing ? groundPart : undefined} showing={showing} gone={!ground} rise={rise} onRisen={() => risen.current()} join={join} out={out} arrive={() => (state === 'ok' ? Promise.race([arriving.current, new Promise((ok) => setTimeout(ok, 9000))]) : Promise.resolve())} onInset={(i) => { groundInset.current = i; tellInset() }} onShown={(on) => { if (on) flight.current?.setActive(false, { unload: small }); setLanded(on) }} onLeave={() => { if (showing) return; const id = (ground ?? down)!; if (before.current === id) history.back(); else go({ at: 'person', id }) }} />}
        {state === 'loading' && <div class="center-say pane"><p role="status">{slow ? 'Still opening the maps…' : 'Opening the maps…'}</p>{slow && <button class="btn" onClick={() => go({ at: 'list', id: null })}>Read the list while you wait</button>}</div>}
        {state === 'bad' && <Broken onRetry={() => setTry(tryNo + 1)} onList={() => go({ at: 'list', id: person?.id ?? null })} />}
        {route.at !== 'home' && !showing && <>
          <div class="plate pane" data-g="24,.8,.45"><h1>{f.site.title}</h1><Where v={view} at={!!person} /></div>
          <nav class="dock" aria-label="Main">
            <button class="btn" onClick={home} disabled={state !== 'ok'}><Icon name="everyone" />Whole family</button>
            <button class="btn" onClick={() => setOver({ is: 'find' })} aria-keyshortcuts="/"><Icon name="find" />Find someone</button>
            <button class="btn" onClick={() => go({ at: 'list', id: null })}><Icon name="list" />List</button>
            <button class="btn" onClick={() => setOver({ is: 'menu' })}><Icon name="more" />More</button>
          </nav>
          {state === 'ok' && !(person && small) && <YearBar first={f.first} year={view.year} upright={upright} onYear={(y, fast) => { if (person) go({ at: 'above' }); flight.current?.goYear(y, { instant: fast }) }} />}
          {state === 'ok' && !(person && small) && !upright && <div class="zoom pane" data-g="26,.7,.42"><button class="icon-btn" onClick={() => flight.current?.zoom(1.5)} aria-label="Closer"><Icon name="plus" /></button><button class="icon-btn" onClick={() => flight.current?.zoom(1 / 1.5)} aria-label="Farther"><Icon name="minus" /></button></div>}
          {state === 'ok' && learn < 3 && !(small && person) && <Hint n={learn} small={small} person={!!person} onSkip={() => { setLearn(3); set({ learned: true }) }} />}
        </>}
        {route.at === 'person' && !showing && (person
          ? <Sheet id={person.id} small={small} swap={!!down} label={callThem(person)} closeText="Close and go back to the family" onClose={() => go({ at: 'above' })} onInset={(i) => { insets.current = i; tellInset() }} head={<PersonHead f={f} p={person} heading={head} onPicture={picture} />}>
              <PersonBody f={f} p={person} onOpen={open} onPicture={picture} onLand={f.site.parts.landing ? () => go({ at: 'home', id: person.id }) : null} />
            </Sheet>
          : <div class="center-say pane" role="alert"><p>We can’t find that person. The link may be old.</p><button class="btn main" onClick={home}>See the whole family</button></div>)}
        {route.at === 'home' && !ground && <div class="center-say pane" role="alert"><p>There’s no place to land here.</p><button class="btn main" onClick={home}>See the whole family</button></div>}
      </main>}

      {list && <ListView f={f} id={route.id} canFly={state !== 'bad'} onOpen={(id) => go({ at: 'list', id })} onAll={() => go({ at: 'list', id: null })} onFly={(id) => { setStarted(true); go(id ? { at: 'person', id } : { at: 'above' }) }} onPicture={picture} />}

      {showing && <Show steps={steps} at={showAt} onStep={showStep} onLeave={endShow} onBand={tellInset} />}
      {over?.is === 'find' && <Finder f={f} onOpen={(id) => leaveOver(() => open(id))} onClose={() => setOver(null)} onList={() => leaveOver(() => go({ at: 'list', id: null }))} />}
      {over?.is === 'menu' && <Menu s={s} set={set} showing={showing} onClose={() => setOver(null)} onShow={steps.length && state === 'ok' ? startShow : null} onList={() => leaveOver(() => go({ at: 'list', id: null }))} onLearn={state === 'ok' ? () => leaveOver(() => { from.current = null; setLearn(0); home() }) : null} />}
      {over?.is === 'picture' && <Viewer key={over.list[over.i]?.id} list={over.list} start={over.i} still={s.still} showing={showing} onClose={() => (showing ? endShow() : setOver(null))} />}
    </>
  )
}

/** How much of the bottom the showing's words take. */
export const bandHeight = () => parseFloat(document.documentElement.style.getPropertyValue('--band')) || innerHeight * 0.28

/** Where you are: the year, the land and the map under you. */
function Where({ v, at }: { v: FlightView; at: boolean }) {
  if (v.all && v.from) return <p class="where"><b>{`${v.from} to today`}</b></p>
  // At somebody's stop the land is where they lived, which isn't always where they were in the year they were born. Their label has both years.
  if (at && v.land) return <p class="where"><b>{v.land}</b>{v.map && <small>{v.map}</small>}</p>
  return <p class="where"><b>{v.year >= 2000 ? 'Today' : `Around ${Math.round(v.year / 10) * 10}`}</b>{v.land && <span>{v.land}</span>}{v.map && <small>{v.map}</small>}</p>
}

function Opening({ f, state, part, slow, onStart, onFind, onList, onRetry }: { f: Family; state: FlightState; part: number; slow: boolean; onStart(): void; onFind(): void; onList(): void; onRetry(): void }) {
  return (
    <main class={`opening ${state}`} id="main">
      <div class="opening-in">
        <h1>{f.site.title}</h1>
        <p>Everyone who led to you, over the places they lived. Fly forward to go back in time.</p>
        {state === 'bad' ? <div class="acts" role="alert"><p>The maps didn’t open on this device.</p><button class="btn main" onClick={onList}>Read the family as a list</button><button class="btn" onClick={onRetry}>Try again</button></div>
          : <div class="acts"><button class="btn main" onClick={onStart} disabled={state !== 'ok'}>{state === 'ok' ? 'Start flying' : 'Opening the maps…'}</button><button class="btn" onClick={onFind}><Icon name="find" />Find someone</button><button class="btn" onClick={onList}><Icon name="list" />Read the list</button></div>}
        {state === 'loading' && <div class="load" role="progressbar" aria-label="Opening the maps" aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${Math.max(0.03, part)})` }} /></div>}
        {state === 'loading' && slow && <p class="slow">This is taking a while. The list is ready now.</p>}
      </div>
      {f.site.madeUp && <p class="made-up">The Merrows are a made-up family.</p>}
    </main>
  )
}

const Broken = ({ onRetry, onList }: { onRetry(): void; onList(): void }) => <div class="center-say pane" role="alert"><p>The maps stopped working. Everyone is still in the list.</p><div class="acts"><button class="btn main" onClick={onList}>Read the list</button><button class="btn" onClick={onRetry}>Try the maps again</button></div></div>

function Hint({ n, small, person, onSkip }: { n: number; small: boolean; person: boolean; onSkip(): void }) {
  const text = n === 0 && person ? '' : n === 0 ? (small ? 'Drag down to go back in time' : 'Drag down, or scroll, to go back in time') : n === 1 ? (small ? 'Tap anyone' : 'Press anyone') : person ? 'Press Whole family to see everyone' : ''
  if (!text) return null
  return <div class="hint pane" role="status"><i class={`hand h${n}`} aria-hidden="true" /><span>{text}</span><button class="icon-btn" onClick={onSkip} aria-label="Hide the tips"><Icon name="close" /></button></div>
}
