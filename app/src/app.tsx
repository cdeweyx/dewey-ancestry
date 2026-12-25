import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from './data/family.ts'
import { nameFor, nearestOnMap, stopAt } from './data/family.ts'
import { getRest, isFull } from './data/rest.ts'
import type { Person, Picture } from './data/types.ts'
import { createPlainFlight } from './flight/plain.ts'
import type { CreateFlight, Flight, FlightView, Inset } from './flight/types.ts'
import type { LandStep } from './landing.ts'
import { loadLanding } from './landing.ts'
import { came, go, href, parse, shutChapter, useRoute, type Route } from './route.ts'
import { useSettings, useSmall, useTall } from './settings.ts'
import { faceOf, lastPressed } from './ui/bits.tsx'
import { kinInside, kinLine, kinWord } from './data/words.ts'
import { Everyone } from './ui/everyone.tsx'
import { Find } from './ui/find.tsx'
import { Ground } from './ui/ground.tsx'
import { Icon } from './ui/icons.tsx'
import { ListView } from './ui/list.tsx'
import { Page } from './ui/page.tsx'
import { askForPictures, OpenPicture } from './ui/picture.tsx'
import { Show } from './ui/show.tsx'
import { buttonOf, picturesOf, type Step } from './ui/step.ts'
import type { Hand } from './opening/opening.tsx'
import { HAND, LIFT, Opening, TAKE } from './opening/opening.tsx'
import type { Eye } from './opening/hand.ts'
import { GROUND } from './opening/hand.ts'
import { POSE, poseOf } from './opening/scene.ts'
import { YearBar } from './ui/yearbar.tsx'
import { Frame } from './views/frame.tsx'
import { labelOf, spotAt } from './views/names.ts'
import { Name, takeStrip, useStrip } from './views/name.tsx'
import { leftAt, Nav, switching } from './views/switcher.tsx'
import { isOld, shown } from './views/load.ts'
import type { Offer } from './views/view.ts'

type Over = null | { is: 'find' } | { is: 'picture'; list: Picture[]; i: number; /** The one that was pressed, and its button */ from: number; button: HTMLElement | null }
type FlightState = 'loading' | 'ok' | 'bad'

/** Whose page is open there. */
const pageOn = (r: Route) => (r.at === 'person' || r.at === 'everyone' ? r.id : r.at === 'view' ? r.person : null)

export function App({ f: family }: { f: Family }) {
  const [full, setFull] = useState(isFull(family.site)), [noRest, setNoRest] = useState(false)
  // What the pages say comes after the names. The people stay the same ones, and anything worked out from them is worked out again.
  const f = useMemo(() => ({ ...family }), [full])
  const route = useRoute()
  const small = useSmall(), phone = useRef(small); phone.current = small
  const tall = useTall()
  const [s, set] = useSettings()
  const [over, setOverNow] = useState<Over>(null)
  const [started, setStarted] = useState(route.at !== 'above')
  // The opening stays up until the flight is drawing behind it, then fades off it. The flight starts at once, while nothing moves,
  // and the opening's red line sets off when it's there.
  const [cover, setCover] = useState<'up' | 'wanted' | 'fading' | 'gone'>(route.at === 'above' ? 'up' : 'gone')
  // Everybody sees the whole family from above first, and nothing flies in unless they press Start here. A hand on the picture
  // gets the map at once, right where the hand has it, and the view stays up there until they come closer themselves.
  const [stay, setStay] = useState(false) // a hand took the opening's picture, so the map stays right there
  const above = useRef(false), hand = useRef<Hand | null>(null)
  const [state, setState] = useState<FlightState>('loading')
  const [, setPart] = useState(0)
  const [slow, setSlow] = useState(false)
  const [tryNo, setTry] = useState(0)
  const views = useMemo(viewStore, []) // ten times a second while it flies, so only the few words that show it redraw
  const [landed, setLanded] = useState(false)
  const ground0 = f.site.tree?.ground // the land with nobody on it, the same picture the opening stands on
  const [drawn, setDrawn] = useState(false)
  const [bare, setBare] = useState(false) // the still is gone, once the land has faded in over it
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
  const insets = useRef<Partial<Inset>>({}), roomNow = useRef({ right: 0, bottom: 0 }), [room, setRoom] = useState(roomNow.current), [lit, setLit] = useState<ReadonlySet<string> | null>(null), [offers, setOffers] = useState<Offer[] | null>(null)
  const live = useRef({ route, showAt, started, away: false })
  // The page you came down from, when it's the step just before this one. Going back up is then a step back, and not one more step.
  const before = useRef<string | null>(null)
  const last = useRef(route), under = useRef<Route | null>(null), someone = useRef<string | null>(null)
  if (last.current !== route) { under.current = last.current; before.current = route.at === 'home' && pageOn(last.current) === route.id && came.byPress ? route.id : null; last.current = route }
  leftAt(route); someone.current = pageOn(route) ?? someone.current
  const list = route.at === 'list', every = route.at === 'everyone' ? route : null, view = route.at === 'view' ? route : null
  // The list and the views beside the map cover it. The map is put away meanwhile, and never loads just to wait behind them.
  const away = list || !!every || !!view
  const showing = showAt !== null
  live.current = { route, showAt, started, away }
  const person = route.at === 'person' || route.at === 'home' ? f.get(route.id) : undefined

  // Anything that opens over the page closes with the browser's Back, which is what a thumb reaches for on a phone.
  // The step says what's open, so Forward opens the same thing again.
  const step = (): Step | undefined => history.state?.over
  const kept = useRef<{ visit: number; list: Picture[]; button: HTMLElement | null } | null>(null), soon = useRef(0)
  // One step back at a time, however fast it's pressed. What was picked in it opens after that, so its step is never left behind.
  const stepping = useRef(false), then = useRef<(() => void) | null>(null)
  const stepBack = useCallback(() => { if (!stepping.current) { stepping.current = true; history.back() } }, [])
  const setOver = useCallback((o: Over) => {
    clearTimeout(soon.current)
    if (!o && step()) return stepBack()
    // On a computer Find Someone lies over the page like a menu, so it isn't a step of its own.
    if (o && (o.is === 'picture' || phone.current)) {
      if (o.is === 'picture') kept.current = { visit: Date.now(), list: o.list, button: o.button }
      const over: Step = o.is === 'picture' ? { is: 'picture', visit: kept.current!.visit, ids: o.list.map((x) => x.id), i: o.i, from: o.from } : { is: 'find' }
      if (step()) history.replaceState({ over }, ''); else history.pushState({ over }, '')
    }
    setOverNow(o)
  }, [])
  /** The arrows went on to another one, so that's the one Forward opens. */
  const turned = (i: number) => { const s = step(); if (s?.is === 'picture' && i >= 0) history.replaceState({ over: { ...s, i } }, '') }
  /** Opens what the step says, or closes what was open when it says nothing. */
  const follow = useRef((_fresh: boolean) => {})
  follow.current = (fresh) => {
    clearTimeout(soon.current)
    const s = step()
    if (!s) return setOverNow(null)
    if (s.is === 'find' && finds && !fresh) return setOverNow({ is: 'find' })
    if (s.is === 'picture' && !full) return // it follows once the pictures are here
    const mine = s.is === 'picture' && kept.current?.visit === s.visit ? kept.current : null
    const found = s.is !== 'picture' ? null : mine ? { list: mine.list, i: s.i, from: s.from } : picturesOf(f, s)
    if (!found) { setOverNow(null); stepBack(); return } // nothing to open, so the page is simply there
    // It grows out of its own place, so after a reload, or on the way back from another view, that page comes first.
    const since = performance.now(), look = () => {
      const now = step(); if (now?.is !== 'picture' || now.visit !== (s as typeof now).visit) return
      const held = mine?.button?.isConnected ? mine.button : null, button = held ?? buttonOf(found.list[found.from].id)
      if ((!button || href(parse(location.hash)) !== href(live.current.route)) && performance.now() - since < 1500) { soon.current = window.setTimeout(look, 60); return }
      if (button && !held) { const r = button.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) button.scrollIntoView({ block: 'center', behavior: 'instant' }) }
      setOverNow({ is: 'picture', ...found, button })
    }
    look()
  }
  useEffect(() => { const back = () => { stepping.current = false; follow.current(false); const next = then.current; then.current = null; next?.() }; addEventListener('popstate', back); return () => { removeEventListener('popstate', back); clearTimeout(soon.current) } }, [])
  useEffect(() => { if (full && step()) follow.current(true) }, [full])
  const leaveOver = (next: () => void) => { clearTimeout(soon.current); if (step()) { then.current ??= next; stepBack() } else { setOverNow(null); next() } }

  // ---- the flight
  const tellInset = useCallback(() => {
    if (live.current.away) return // the map stays as it was left
    const upright = innerHeight > innerWidth, phone = document.documentElement.clientWidth <= 760 && upright, onPerson = live.current.route.at === 'person'
    const base = phone ? { top: onPerson ? 100 : 76, right: 80, bottom: 92, left: 0 } : { top: 76, right: 0, bottom: 104, left: 0 }
    // With the frame, nothing stands at the sides of a phone: only the row, below. An open page takes most of the height, and there a
    // face would slide under the name. Held sideways it's as little as the name and the row take.
    if (switching && document.querySelector('.row')) {
      // Measured, so the clock's space and the home bar's are in it: 54 and 68 from the edges without them.
      const name = document.querySelector('.name')?.getBoundingClientRect().bottom ?? 54, row = innerHeight - document.querySelector('.row')!.getBoundingClientRect().top
      Object.assign(base, upright ? { top: onPerson ? name + 10 : 0, right: 0, bottom: row + 30 } : { top: name, right: 0, bottom: row })
    }
    if (document.querySelector('.hint')) base.bottom += 76 // nobody stands behind the tip
    if (groundInset.current) return flight.current?.setInset(groundInset.current)
    // While the title is up, the flight keeps the opening's own framing, so the two views line up when one takes over.
    if (live.current.route.at !== 'above') above.current = false
    if (!live.current.started || above.current) return flight.current?.setInset({ top: 0, right: 0, left: 0, bottom: innerHeight * 2 * poseOf(innerWidth < innerHeight ? 'tall' : 'wide', innerHeight).up })
    const i = { right: Math.max(insets.current.right ?? 0, roomNow.current.right), bottom: Math.max(insets.current.bottom ?? 0, roomNow.current.bottom) }
    flight.current?.setInset(live.current.showAt !== null ? { top: 30, right: 0, bottom: bandHeight() + 16, left: 0 } : { top: base.top, right: Math.max(base.right, i.right ?? 0), bottom: Math.max(base.bottom, i.bottom ?? 0), left: 0 })
  }, [])
  const takeRoom = useCallback((i: Partial<Inset>) => { const r = { right: i.right ?? 0, bottom: i.bottom ?? 0 }; if (r.right === roomNow.current.right && r.bottom === roomNow.current.bottom) return; roomNow.current = r; setRoom(r); tellInset() }, [])
  useEffect(tellInset, [learn, started, person?.id, state, away]) // a page can close while another view covers the map
  useEffect(() => { addEventListener('resize', tellInset); return () => removeEventListener('resize', tellInset) }, [])
  // Maps that fail to load, lose the graphics chip or draw nothing get two more tries by themselves, each on a new canvas, since a lost
  // connection stays with the old one. After that the page says so, and everything but the map still works.
  const failed = useRef(0), pause = useRef(0)
  const retry = () => { failed.current = 0; setTry((n) => n + 1) }
  // Asked for from the button, the words around it change and the button stays, so a keyboard is still on it. Once there's land, it's on the map.
  const [asked, setAsked] = useState(false), pressed = useRef(false)
  const askAgain = () => { pressed.current = true; setAsked(true); retry() }
  const landed0 = () => { if (!pressed.current) return; pressed.current = false; const on = document.activeElement; if (on === document.body || on?.closest('.center-say')) canvas.current?.focus({ preventScroll: true }); setAsked(false) }
  const again = (why = '') => {
    if (why === 'no-webgl' || failed.current >= 2) return setState('bad')
    setState('loading'); clearTimeout(pause.current); pause.current = window.setTimeout(() => setTry((n) => n + 1), [400, 2000][failed.current++])
  }
  useEffect(() => () => clearTimeout(pause.current), [])
  // The rest of the family file waits for the map, so the map is ready sooner. Going anywhere that needs it asks at once.
  const need = !full && !noRest && (state !== 'loading' || slow || route.at !== 'above' || !!over)
  const askRest = () => { setNoRest(false); getRest(family.site).then(() => setFull(true), async (e) => { console.warn('The pages did not come:', e); if (await isOld()) return location.reload(); setNoRest(true) }) }
  useEffect(() => { if (need) askRest() }, [need])
  useEffect(() => {
    if (away && !flight.current) return // a view beside the map never waits for the maps, or loads them
    if (flight.current) return
    let gone = false
    setState('loading'); setSlow(false); setPart(0)
    const t = setTimeout(() => setSlow(true), 7000)
    const url = f.site.parts.flight
    const start = async () => {
      let create: CreateFlight = createPlainFlight
      if (url && !new URLSearchParams(location.search).has('plain')) create = (await import(/* @vite-ignore */ new URL(url + (tryNo ? `?try=${tryNo}` : ''), document.baseURI).href)).createFlight // a browser remembers a script that failed
      const fl = await create({
        canvas: canvas.current!, labels: labels.current!, family: f.site, base: url ? new URL(url.replace(/[^/]*$/, ''), document.baseURI).href : '',
        photo: (id) => {
          const p = f.get(id), pic = p && faceOf(p), face = pic?.face
          if (!face) return null
          const x = face[Math.min(1, face.length - 1)], src = new URL(x.src, document.baseURI).href
          return pic.max && x.w < 300 ? { src, max: Math.round(x.w / 4.6) } : src // a small print stays small enough to be sharp
        },
        record: (id) => { const r = f.site.records?.[id]; return r ? { ...r, src: new URL(r.src, document.baseURI).href } : null },
        words: (id) => { const p = f.get(id); return p ? { name: nameFor(f, p), kin: kinWord(f, p), line: kinLine(f, p) } : null },
        quality: small ? 'light' : 'full', reduced: s.still || !!ground0, onProgress: setPart, // the still is the way in, so the land doesn't need its own fade
      })
      if (gone) return fl.destroy()
      flight.current = fl; flown.current = ''
      // Waking up behind the ground, the flight passes through other years on its way back. The plate keeps the person's.
      fl.on('view', (v) => { const keep = yearOf.current; if (keep && live.current.route.at !== 'above' && Date.now() < keep.until) v = { ...v, year: keep.year }; views.set(v.atHome ? { ...v, year: 2026 } : v); if (above.current && !v.all) { above.current = false; tellInset() } })
      fl.on('press', ({ id }) => { if (live.current.showAt !== null) return; if (id) go({ at: 'person', id }); else if (live.current.route.at === 'person') go({ at: 'above' }) })
      fl.on('leave', () => { if (live.current.showAt === null && live.current.route.at === 'person' && !history.state?.over) go({ at: 'above' }) })
      fl.on('lost', () => { fl.destroy(); flight.current = null; again() })
      tellInset()
      setState('ok')
    }
    start().catch((e) => { console.warn('The flight did not start:', e); if (url) fetch(url, { method: 'HEAD' }).catch(() => {}); if (!gone) again(e?.reason) }).finally(() => clearTimeout(t))
    return () => { gone = true; clearTimeout(t) }
  }, [tryNo, away])
  // The still of the first view stays up until the land is really on screen, so there's never a blank sky between them. Start waits
  // for that too, so the map answers the hand from the first moment. The faces come a little later, so an unhurried visitor sees them fade in together.
  const [land0, setLand0] = useState(false)
  useEffect(() => {
    setLand0(false); setDrawn(false); setBare(false); if (state !== 'ok') return
    let t0 = performance.now(), raf = 0, wait = 0, n = 0, shown = false
    // The canvas is blank until the map draws in that frame. Asking again from inside this one would keep this look ahead of the map
    // in every frame after it, and it would never see land. After the frame, the map has already asked, so this comes second.
    const next = () => { wait = window.setTimeout(() => { raf = requestAnimationFrame(look) }) }
    const look = () => {
      if (live.current.away) { t0 = performance.now(); n = 0; return next() } // put away, it isn't drawing on purpose
      const waited = performance.now() - t0; n++
      if (hasLand(canvas.current, live.current.started ? 12 : 50)) { failed.current = 0; landed0(); return setLand0(true) }
      if (live.current.started && waited > 1500 && !shown) { shown = true; setLand0(true) } // somebody who came straight to a person isn't held up
      if (waited > 6000 && n > 60) { console.warn('The flight drew nothing'); flight.current?.destroy(); flight.current = null; return again() }
      next()
    }
    raf = requestAnimationFrame(look); return () => { clearTimeout(wait); cancelAnimationFrame(raf) }
  }, [state])
  // Under the opening it settles into the opening's own view, so it's already there when somebody reaches for it.
  useEffect(() => { if (!land0 || cover !== 'up') return; const { x, z, d } = POSE[innerWidth < innerHeight ? 'tall' : 'wide']; tellInset(); flight.current?.setView({ x, z, d, sel: null }) }, [land0])
  useEffect(() => { if (!land0 || drawn) return; const t = setTimeout(() => setDrawn(true), started ? 0 : 700); return () => clearTimeout(t) }, [land0, started])
  useEffect(() => { if (!drawn) return; const t = setTimeout(() => setBare(true), 400); return () => clearTimeout(t) }, [drawn])
  const [calm, setCalm] = useState(!!ground0)
  useEffect(() => { if (!land0) return; const t = setTimeout(() => setCalm(false), 1200); return () => clearTimeout(t) }, [land0])
  useEffect(() => { flight.current?.setReduced(s.still || calm) }, [s.still, state, calm])
  useEffect(() => {
    const tell = () => { flight.current?.setActive(!document.hidden && !away && !landed && (started || cover !== 'up' || !land0 || calm), { unload: landed && small }) }
    tell(); document.addEventListener('visibilitychange', tell); return () => document.removeEventListener('visibilitychange', tell)
  }, [away, landed, state, started, land0, cover, calm])

  const land = person && f.site.parts.landing ? f.site.landings[person.id] : undefined
  const ground = route.at === 'home' && land ? person!.id : null
  useEffect(() => { if (land) loadLanding(f.site.parts.landing!).catch(() => {}) }, [!!land])
  useEffect(() => {
    if (ground) { setDown(ground); setOut(false); setRise(false); waking.current = Promise.resolve(); if (!yearOf.current || Date.now() > yearOf.current.until) { const v = views.get(); yearOf.current = v.atHome ? null : { year: v.year, until: Infinity } }; return }
    if (!down) return
    if (away) { groundInset.current = null; yearOf.current = null; setLanded(false); return setDown(null) }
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
  }, [ground, away])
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
    return x.goTo(at.id, { instant, place: stopAt(at), ...(at.id === p.id ? {} : { also: `with ${nameFor(f, p)}, ${kinInside(f, p)}` }) })
  }

  const first = useRef(true), flown = useRef('')
  useEffect(() => {
    if (state !== 'ok' || away || showing) return
    // Back from a view to the same place: the map is where it was left, so nothing moves.
    const here = `${route.at} ${person?.id ?? ''}`, still = under.current?.at === 'view' && flown.current === here
    flown.current = here
    if (still) return
    const instant = first.current; first.current = false
    if (person) {
      const id = person.id
      if (ground) arriving.current = goLow(id, instant)
      else fly((x) => { tellInset(); return toPerson(x, person, instant) })
      if (!started) setStarted(true)
    } else if (instant) fly((x) => x.home({ instant: true }))
    else fly((x) => x.select(null))
  }, [route.at, person?.id, state])
  useEffect(() => { document.title = person ? `${nameFor(f, person)}, ${f.site.title}` : list || every ? `Everyone, ${f.site.title}` : view ? `${view.person && f.get(view.person) ? nameFor(f, f.get(view.person)!) : labelOf(view.view)}, ${f.site.title}` : f.site.title }, [person?.id, list, every, view])

  const open = (id: string) => go(every ? { at: 'everyone', id } : view ? { ...view, person: id, chapter: undefined } : { at: 'person', id })
  /** Reads a chapter in the page that's open, or closes the one being read. */
  const read = (slug: string | null) => { if (route.at !== 'person' && route.at !== 'everyone') return; if (slug) go({ ...route, chapter: slug }); else shutChapter(route, under.current) }
  /** Home always flies. The map wakes with its motion off, so somebody who presses early turns it back on. */
  const flyHome = (x: Flight) => { x.setReduced(s.still); return x.home(s.still ? { instant: true } : {}) }
  const home = () => { if (above.current) { above.current = false; tellInset() } if (route.at !== 'above') { go({ at: 'above' }); setTimeout(() => fly(flyHome), 60) } else fly(flyHome) } // after the page has closed, or closing it would stop the flight home
  // The lit word: back to how this view opens, with nobody's page over it.
  const [starts, setStarts] = useState(0)
  // On an upright phone a sheet dims what's behind it, the name and the choices too. Held sideways it stands beside the view, so nothing is dimmed. The row stays bright, over the sheet.
  const [sheet, setSheet] = useState(false), dim = tall && (sheet || !!pageOn(route) || over?.is === 'picture')
  useEffect(() => { document.documentElement.toggleAttribute('data-dim', switching && tall && !!pageOn(route)) }, [tall, route])
  const toStart = () => { if (!view) return home(); const s = spotAt(view.view, view.path); go({ at: 'view', view: view.view, path: s.part ? [s.part] : [], person: null }); setStarts((n) => n + 1) }
  /** Start Here, or the lit word while the opening is still up. */
  const begin = (here = false) => { if (cover === 'fading') return; if (state === 'bad') retry(); setStay(here); setCover('wanted') } // once it's on its way, asking again changes nothing
  const picture = (l: Picture[], i: number) => full && setOver({ is: 'picture', list: l, i, from: i, button: lastPressed() })
  /** Somebody in an open picture was pressed. On their own page already, it only closes. */
  const openFrom = (id: string) => { if (id === pageOn(route) || (route.at === 'list' && route.id === id)) return setOver(null); leaveOver(() => (route.at === 'list' ? go({ at: 'list', id }) : open(id))) }
  // What opens a picture is fetched once everything else has been quiet for a while, or when the first one is pressed.
  useEffect(() => {
    if (!full || (!away && state === 'loading')) return
    const ask = () => { askForPictures(f).catch(() => {}) }, idle = 'requestIdleCallback' in window
    let n = 0; const t = window.setTimeout(() => { if (idle) n = requestIdleCallback(ask); else ask() }, 3000)
    return () => { clearTimeout(t); if (n) cancelIdleCallback(n) }
  }, [full, away, state])
  useEffect(() => {
    if (route.at !== 'above') { if (cover === 'up' || cover === 'wanted') setCover('gone'); return }
    if (cover !== 'wanted') return
    if (state !== 'ok' || !land0 || !flight.current) return
    const x = flight.current
    let here = true
    // The map wakes at the opening's own view, or wherever a hand has taken it, so what's under the fade is the same place. It eases
    // into its framing, and stops easing the moment it's given a finger, so it only gets one once the two pictures line up.
    const since = performance.now(), proj = (globalThis as any).__flight?.proj as ((x: number, y: number, z: number) => number[]) | undefined
    const take = () => {
      if (!here) return
      const at = hand.current?.eye() ?? POSE[innerWidth < innerHeight ? 'tall' : 'wide'], pass = hand.current?.pass(canvas.current!), mid = hand.current?.middle()
      x.setView({ x: at.x, z: at.z, d: at.d, sel: null })
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!here) return
        const v = mid && proj?.(mid.x, GROUND, mid.z), off = v && Number.isFinite(v[0]) ? Math.hypot(v[0] - innerWidth / 2, v[1] - innerHeight / 2) : 0
        if (off > 2 && performance.now() - since < 900) return take()
        if (stay) { x.pan(0, 0); pass?.() }
        setCover('fading')
      }))
    }
    const awake = Promise.resolve(x.setActive(true))
    if (!stay) Promise.race([awake, new Promise((ok) => setTimeout(ok, 1500))]).then(take)
    else take() // a hand is waiting, so it doesn't wait for a run of smooth frames
    return () => { here = false }
  }, [cover, stay, state, land0, route.at])
  useEffect(() => {
    if (cover !== 'fading') return
    let taken = stay // a hand on the map before it sets off keeps it where it is
    const c = canvas.current, take = () => { taken = true }
    c?.addEventListener('pointerdown', take); c?.addEventListener('wheel', take, { passive: true })
    const go = () => {
      above.current = taken
      setStarted(true)
      if (taken) return // a mouse or a finger is on the map, so there's no focus to show
      if (!history.state?.over) canvas.current?.focus({ preventScroll: true })
      if (live.current.route.at === 'above' && flight.current) flyHome(flight.current)
    }
    // Start Here: the closest family travels to where the map has them, the ground gives way, and then it all sets off.
    const off = !stay && !s.still ? setTimeout(go, LIFT) : (go(), 0)
    const t = setTimeout(() => setCover('gone'), s.still ? 0 : stay ? TAKE : HAND)
    return () => { c?.removeEventListener('pointerdown', take); c?.removeEventListener('wheel', take); clearTimeout(t); clearTimeout(off) }
  }, [cover])

  /** Where the map has somebody's face right now. */
  const where = (id: string) => {
    const p = ((globalThis as any).__flight?.people as any[] | undefined)?.find((q) => q.id === id)
    return p && Number.isFinite(p.sx) ? { x: p.sx, y: p.sy - (p.r0 || p.sr || 0), r: p.r0 || p.sr || 0 } : null
  }

  const spot = (x: number, z: number) => { const v = (globalThis as any).__flight?.proj?.(x, GROUND, z) as number[] | undefined; return v && Number.isFinite(v[0]) ? { x: v[0], y: v[1] } : null }

  // ---- learning to fly: each hint goes away once you've done it
  const from = useRef<number | null>(null)
  const [settled, setSettled] = useState(false) // the first moments fly by themselves, and don't count as learning
  useEffect(() => { if (!started || state !== 'ok') return; const t = setTimeout(() => setSettled(true), 2600); return () => clearTimeout(t) }, [started, state])
  useStrip(canvas, switching && settled && !away)
  useEffect(() => {
    if (!settled || learn > 1 || showing || state !== 'ok') return
    if (learn === 1) { if (route.at === 'person') { set({ learned: true }); setLearn(3) } return }
    const look = () => { const y = views.get().year; if (from.current === null) from.current = y; else if (from.current - y > 60) setLearn(1) }
    look(); return views.on(look)
  }, [route.at, learn, settled, state, showing])

  // ---- the showing
  const steps = f.site.show
  const after = (go: () => void) => setTimeout(go, 60) // once the new address has taken effect, and the flight has begun to wake
  const showStep = (i: number) => {
    setShowAt(i); setStarted(true); setOverNow(null)
    const to = steps[i].go
    if (to.to === 'home') { go({ at: 'above' }); after(() => fly(flyHome)) }
    else if (to.to === 'year') { go({ at: 'above' }); after(() => fly((x) => x.goYear(to.year))) }
    else if (to.to === 'person') { go({ at: 'person', id: to.id }); after(() => fly((x) => toPerson(x, f.get(to.id)!))) }
    else if (to.to === 'land') { const there = live.current.route.at === 'home'; setGroundPart(to.part ?? 'land'); go({ at: 'home', id: to.id }); if (!there) arriving.current = goLow(to.id) }
    else go({ at: 'person', id: to.id }) // their page shows the picture
  }
  const startShow = () => leaveOver(() => {
    document.documentElement.requestFullscreen?.().catch(() => {})
    if (f.site.parts.landing && steps.some((x) => x.go.to === 'land')) loadLanding(f.site.parts.landing).catch(() => {})
    showStep(0)
  })
  const endShow = () => { setShowAt(null); setGroundPart(undefined); setOverNow(null); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); go({ at: 'above' }); after(() => fly(flyHome)) }
  // Without a wheel, pressing the map twice goes closer. The first press may have opened somebody, and then that's all it does.
  const wasAt = useRef(''), downAt = useRef<string[]>([])
  wasAt.current = route.at === 'person' ? route.id : ''
  useEffect(() => {
    const c = canvas.current
    if (!switching || !c) return
    const down = () => { downAt.current = [...downAt.current, wasAt.current].slice(-2) }
    const twice = () => { if (!small && downAt.current[0] === wasAt.current) flight.current?.zoom(1.6) }
    c.addEventListener('pointerdown', down, true); c.addEventListener('dblclick', twice)
    return () => { c.removeEventListener('pointerdown', down, true); c.removeEventListener('dblclick', twice) }
  }, [tryNo, small])
  useEffect(() => { document.documentElement.dataset.show = String(showing); flight.current?.setNames?.(showing); tellInset() }, [showing, state])

  // Everywhere but the title, the old list, the ground and the showing.
  const finds = (started || away || switching) && !list && !showing && route.at !== 'home'
  useLayoutEffect(() => { // ready before the next key
    const k = (e: KeyboardEvent) => {
      if (over || showing || e.defaultPrevented) return
      const typing = (e.target as HTMLElement).closest?.('input,textarea,select')
      if (e.key === 'k' && (e.metaKey || e.ctrlKey) && !e.altKey && finds) { e.preventDefault(); return setOver({ is: 'find' }) }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      if (switching && !away && started && e.target !== canvas.current && /^[-+=]$/.test(e.key)) { e.preventDefault(); flight.current?.zoom(e.key === '-' ? 1 / 1.4 : 1.4) }
      else if (e.key === '/' && finds) { e.preventDefault(); setOver({ is: 'find' }) }
      else if (e.key === 'Escape' && (route.at === 'person' || route.at === 'everyone') && route.chapter) read(null)
      else if (e.key === 'Escape' && route.at === 'person') go({ at: 'above' })
      else if (e.key === 'Escape' && (route.at === 'list' || route.at === 'everyone') && route.id) go({ at: route.at, id: null })
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [over, showing, route, finds])

  const upright = tall
  // A picture that was just closed stays until it's back where it came from, instead of blinking out.
  // Worked out while drawing, so the same window carries on and never starts over.
  type Shown = Extract<Over, { is: 'picture' }>
  const wasOver = useRef<Over>(null), left = useRef<Shown | null>(null), nth = useRef(0), [, redraw] = useState(0)
  if (wasOver.current !== over) { left.current = !over && wasOver.current?.is === 'picture' ? wasOver.current : null; wasOver.current = over; if (over) nth.current++ }
  // The same for a person's page.
  const wasOn = useRef<Person | null>(null), off = useRef<Person | null>(null)
  const onPage = route.at === 'person' && !showing && person ? person : null
  if (wasOn.current !== onPage) { off.current = !onPage && route.at === 'above' && !showing ? wasOn.current : null; wasOn.current = onPage }
  useEffect(() => { if (onPage || !off.current) return; const t = setTimeout(() => { off.current = null; redraw((n) => n + 1) }, 300); return () => clearTimeout(t) }, [onPage])
  const page = onPage ?? off.current
  const picked = over?.is === 'picture' ? over : over ? null : left.current, covered = away, shut = !!over && (small || over.is === 'picture')
  const waiting = full ? null : <Wait bad={noRest} onRetry={askRest} />
  const say = useMemo(() => (person && !list ? `${nameFor(f, person)}. ${f.relation(person)}` : ''), [person, list])

  const hidden = !away && (cover === 'up' || cover === 'wanted') // the map is under the opening, so nobody lands on it yet
  return (
    <>
      <a class="skip" href="#/everyone">Everyone’s Names on One Page</a>
      <div data-state={state} class={`sky${drawn || !ground0 || cover !== 'gone' ? ' drawn' : ''}${covered ? ' covered' : ''}${cover !== 'gone' ? ' under' : ''}`} inert={covered || over?.is === 'picture' || undefined}>
        {cover === 'gone' && !bare && !away && ground0 && <picture><source media="(max-aspect-ratio: 1/1)" srcset={ground0.tall} /><img class="first-view" alt="" src={ground0.wide} fetchpriority="high" /></picture>}
        <canvas key={tryNo} ref={canvas} class="flight" tabIndex={hidden ? -1 : 0} aria-hidden={hidden || undefined} role="application" aria-label={`${f.site.title} from above. Arrow keys fly, plus and minus go closer and farther. Everyone’s names are also on one page.`} />
        <div ref={labels} class="flight-labels" aria-hidden="true" />
      </div>
      <p class="sr" role="status">{cover === 'wanted' && state !== 'bad' ? 'Opening the map…' : say}</p>

      {!away && cover !== 'gone' && <Opening framed={switching} f={f} state={state} still={s.still} waiting={cover === 'wanted'} leaving={cover === 'fading'} where={where} spot={spot} hand={hand} view={() => { const v = flight.current?.getView() as Eye | undefined; return v && v.d > 0 ? v : null }} ready={land0} byHand={stay} onStart={begin} onFind={() => setOver({ is: 'find' })} onList={() => go({ at: 'everyone', id: null })} onRetry={retry} />}

      {/* On the opening the name is the big one, and it lands right where this one takes over. */}
      {switching && !showing && !list && route.at !== 'home' && cover === 'gone' && <Name title={f.site.title} dim={dim} inert={shut || dim} look={() => { if (!live.current.away) takeStrip(canvas.current) }} onHome={home} />}
      {!showing && <Nav route={route} small={small} early={cover !== 'gone' && !away} dim={dim} inert={over?.is === 'find' && small} finding={over?.is === 'find'} onStart={() => { const to = () => { if (cover === 'gone' || away) toStart(); else begin() }; if (over?.is === 'picture') leaveOver(to); else to() }} />}

      {!away && started && <main class={`hud${person && !showing && route.at === "person" ? " with-person" : ""}`} id="main" inert={shut || undefined}>
        {(ground ?? down) && f.get(ground ?? down) && <Ground key={ground ?? down} f={f} p={f.get(ground ?? down)!} still={s.still} small={small} part={showing ? groundPart : undefined} showing={showing} gone={!ground} rise={rise} onRisen={() => risen.current()} join={join} out={out} arrive={() => (state === 'ok' ? Promise.race([arriving.current, new Promise((ok) => setTimeout(ok, 9000))]) : Promise.resolve())} onInset={(i) => { groundInset.current = i; tellInset() }} onShown={(on) => { if (on) flight.current?.setActive(false, { unload: small }); setLanded(on) }} onLeave={() => { if (showing) return; const id = (ground ?? down)!; if (before.current === id) history.back(); else go({ at: 'person', id }) }} />}
        {state === 'loading' && !asked && <div class="center-say pane"><p role="status">Opening the map…</p>{slow && <button class="btn" onClick={() => go({ at: 'everyone', id: null })}>Everyone</button>}</div>}
        {(state === 'bad' || asked) && <Broken busy={state !== 'bad'} onRetry={askAgain} onList={() => go({ at: 'everyone', id: person?.id ?? null })} />}
        {route.at !== 'home' && !showing && <>
          {!switching && <div class="plate pane" data-g="24,.8,.45"><h1><button onClick={home} disabled={state !== 'ok'} aria-label={`${f.site.title}, see everyone`}>{f.site.title}</button></h1><Where views={views} at={!!person} /></div>}
          {steps.length > 0 && !small && !shown.includes('summary') && <nav class="dock" aria-label="Main"><button class={switching ? 'dw dw-glass dw-find' : 'btn'} onClick={startShow} disabled={state !== 'ok'}><Icon name="screen" />Present</button></nav>}
          {state === 'ok' && !(person && (small || switching)) && !(switching && small) && <Years views={views} first={f.first} fixed={person ? person.born?.year ?? person.died?.year : undefined} upright={upright || switching} even={switching} onYear={(y, fast) => { if (person) go({ at: 'above' }); flight.current?.goYear(y, { instant: fast }) }} />}
          {state === 'ok' && !(person && small) && !upright && !switching && <div class="zoom pane" data-g="34,.7,.42"><button class="icon-btn" onClick={() => flight.current?.zoom(1.5)} aria-label="Closer"><Icon name="plus" /></button><button class="icon-btn" onClick={() => flight.current?.zoom(1 / 1.5)} aria-label="Farther"><Icon name="minus" /></button></div>}
          {state === 'ok' && !switching && learn < 3 && !over && !(small && person) && <Hint n={learn} small={small} person={!!person} onSkip={() => { setLearn(3); set({ learned: true }) }} />}
        </>}
        {(page || route.at === 'person' && !showing) && (page
          ? <Page f={f} p={page} wait={waiting} chapter={route.at === 'person' ? route.chapter : undefined} leaving={!onPage} small={small} swap={!!down} closeText="Close" onClose={() => go({ at: 'above' })} onChapter={(c) => read(c)} onInset={(i) => { insets.current = i; tellInset() }} onOpen={open} onPicture={picture} onLand={f.site.parts.landing ? () => go({ at: 'home', id: page.id }) : null} />
          : <div class="center-say pane" role="alert"><p>We can’t find that person.</p><button class="btn main" onClick={() => go({ at: 'everyone', id: null })}>Everyone</button></div>)}
        {route.at === 'home' && !ground && <div class="center-say pane" role="alert"><p>There’s no map for this person.</p><button class="btn main" onClick={home}>Back</button></div>}
      </main>}

      {!full && away && <main class="view dw dw-wall" id="main"><div class="view-say">{waiting}</div></main>}
      {full && list && <ListView f={f} small={small} id={route.id} canFly={state !== 'bad'} onOpen={(id) => go({ at: 'list', id })} onAll={() => go({ at: 'list', id: null })} onFly={(id) => { setStarted(true); go(id ? { at: 'person', id } : { at: 'above' }) }} onPicture={picture} />}

      {full && view && <Frame f={f} route={view} under={under.current} last={someone.current} start={starts} small={small} still={s.still} inert={shut} room={room} lit={lit} onSheet={setSheet} onOffer={setOffers} onPicture={picture} />}

      {showing && <Show steps={steps} at={showAt} onStep={showStep} onLeave={endShow} onBand={tellInset} />}
      {full && every && <Everyone f={f} searching={over?.is === 'find'} id={every.id} chapter={every.chapter} onChapter={read} small={small} canFly={state !== 'bad'} inert={shut} onOpen={open} onClose={() => go({ at: 'everyone', id: null })} onSee={(id) => { setStarted(true); go({ at: 'person', id }) }} onPicture={picture} />}
      {finds && <Find f={f} offers={offers} small={small} open={over?.is === 'find'} inert={over?.is === 'picture' && !small} onOpen={() => setOver({ is: 'find' })} onClose={() => setOver(null)} onPick={(id) => leaveOver(() => open(id))} onOffer={(o) => leaveOver(o.go)} onEveryone={every ? null : () => leaveOver(() => go({ at: 'everyone', id: null }))} onLit={setLit} onInset={takeRoom} />}
      {picked && <OpenPicture key={nth.current} f={f} list={picked.list} start={picked.i} from={picked.from} button={picked.button} onTurn={turned} small={small} still={s.still} high={list} leaving={!over} onClose={() => setOver(null)} onGone={() => { left.current = null; redraw((n) => n + 1) }} openPerson={openFrom} />}
    </>
  )
}

/** How much of the bottom the showing's words take. */
export const bandHeight = () => parseFloat(document.documentElement.style.getPropertyValue('--band')) || innerHeight * 0.28

interface Views { get(): FlightView; set(v: FlightView): void; on(f: () => void): () => void }
const viewStore = (): Views => { let v: FlightView = { year: 2026, atHome: true }; const on = new Set<() => void>(); return { get: () => v, set: (n) => { v = n; for (const f of [...on]) f() }, on: (f) => { on.add(f); return () => { on.delete(f) } } } }
/** Redraws only when what it shows has changed. */
function useView(views: Views, part: (v: FlightView) => string | number) {
  const [, again] = useState<string | number>('')
  useEffect(() => { const tell = () => again(part(views.get())); tell(); return views.on(tell) }, [])
  return views.get()
}
function Years({ views, fixed, ...rest }: { views: Views; fixed?: number; first: number; upright: boolean; even: boolean; onYear(y: number, live: boolean): void }) {
  const v = useView(views, (x) => Math.round(x.year))
  return <YearBar {...rest} year={fixed ?? v.year} />
}

/** Whether the flight has drawn land yet: a blank sky is one color all over. Asked in the same frame it draws in. */
const hasLand = (c: HTMLCanvasElement | null, atLeast: number) => {
  try {
    const t = document.createElement('canvas'); t.width = t.height = 12; const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(c!, 0, 0, 12, 12)
    const d = x.getImageData(0, 0, 12, 12).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 250) return false; lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]) }
    return hi - lo > atLeast
  } catch { return false }
}

/** Where you are: the year and the land under you. */
function Where({ views, at }: { views: Views; at: boolean }) {
  const v = useView(views, (x) => `${x.all && x.from} ${x.land} ${x.year >= 2000 ? 0 : Math.round(x.year / 10)}`)
  if (v.all && v.from) return <p class="where"><b>{`${v.from} to today`}</b></p>
  // At somebody's stop the land is where they lived, which isn't always where they were in the year they were born. Their label has both years.
  if (at && v.land) return <p class="where"><b key={v.land}>{v.land}</b></p>
  return <p class="where"><b>{v.year >= 2000 ? 'Today' : `Around ${Math.round(v.year / 10) * 10}`}</b>{v.land && <span>{v.land}</span>}</p>
}

/** While what a page says is on its way. A quick one never shows it. */
function Wait({ bad, onRetry }: { bad: boolean; onRetry(): void }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => { const t = setTimeout(() => setSlow(true), 400); return () => clearTimeout(t) }, [])
  return bad ? <div role="alert"><p>This page didn’t open.</p><button class="btn main" onClick={onRetry}>Try Again</button></div> : slow ? <p role="status">Opening…</p> : null
}
const Broken = ({ busy, onRetry, onList }: { busy: boolean; onRetry(): void; onList(): void }) => <div class="center-say pane" role="alert"><p>{busy ? 'Opening the map…' : 'The map stopped.'}</p><div class="acts"><button class="btn main" aria-disabled={busy || undefined} onClick={() => { if (!busy) onRetry() }}>Try Again</button><button class="btn" onClick={onList}>Everyone</button></div></div>

const tipsSeen = new Set<string>()
function Hint({ n, small, person, onSkip }: { n: number; small: boolean; person: boolean; onSkip(): void }) {
  const text = n === 0 && person ? '' : n === 0 ? (small ? 'Drag down to go back in time' : 'Drag down, or scroll, to go back in time') : small ? 'Tap anyone' : 'Press anyone'
  const seen = tipsSeen.has(text); tipsSeen.add(text)
  const [again] = useState(seen) // it only slides in the first time
  if (!text) return null
  return <div class={`hint pane${again ? ' again' : ''}`} role="status"><i class={`hand h${n}`} aria-hidden="true" /><span>{text}</span><button class="icon-btn" onClick={onSkip} aria-label="Hide the tips"><Icon name="close" /></button></div>
}
