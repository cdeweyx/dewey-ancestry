import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { nameFor } from '../data/family.ts'
import { kinLine, longest } from '../data/words.ts'
import { picturesOf } from '../data/chapters.ts'
import type { Person, Picture } from '../data/types.ts'
import type { Inset } from '../flight/types.ts'
import { pushOver } from '../route.ts'
import { loadLanding, type LandStep, type OnTheGround, type Words } from '../landing.ts'
import { tidy, useFocusHere } from './bits.tsx'
import { Known, Told, Years } from './person.tsx'
import { Icon } from './icons.tsx'
import { Grip, edge, moreBelow, usePull } from './sheet.tsx'

const DEEP: Record<LandStep, number> = { land: 0, page: 1, ink: 2 }
const deep = (): number => history.state?.deep ?? 0

/** The words on the ground, in the same sheet a person has. It moves the same way, and it leaves only for the ink, which it would cover. */
function GroundSheet({ small, label, ready, back, ink, children }: { small: boolean; label: string; /** Its words are here. Until then it has the name. */ ready: boolean; /** Coming back from the ink */ back: boolean; ink(): boolean; children: ComponentChildren }) {
  const { box, full, go, on } = usePull({ small, enter: back, quit: ink })
  useLayoutEffect(() => { const e = box.current!; if (!ready || !e.style.minHeight) return; const was = e.offsetHeight; e.style.minHeight = ''; edge(e, was) }, [ready])
  // Pulling it up is only offered when there's more of it to see.
  const [more, setMore] = useState(true)
  useLayoutEffect(() => { const e = box.current!, look = () => setMore(moreBelow(e)), o = new ResizeObserver(look); look(); o.observe(e); return () => o.disconnect() }, [])
  return <section ref={box} class={`sheet dw ground-sheet${full ? ' full' : ''}`} data-wait={!ready} aria-label={label} {...on}>{small && more && <Grip full={full} go={go} />}{children}</section>
}

/**
 * On the ground at somebody's place: the land, their page, and the ink of their name. One way back the whole time.
 * `join` hands over the flight's canvas once it's low over the town, or null when the ground has to open by itself.
 */
export function Ground({ f, p, still, small, onLeave, onShown, onRisen, gone, rise, out, arrive, join, onInset, onPicture, covered }: { onPicture(l: Picture[], i: number): void; /** A picture is open over it */ covered: boolean; f: Family; p: Person; still: boolean; small: boolean; gone: boolean; rise: boolean; out: boolean; arrive(): Promise<unknown>; join(): { canvas: HTMLCanvasElement; flight: unknown } | null; onRisen(): void; onInset(i: Inset): void; onLeave(): void; onShown(on: boolean): void }) {
  const host = useRef<HTMLDivElement>(null)
  const land = useRef<OnTheGround | null>(null)
  const [words, setWords] = useState<Words | null>(null)
  const [step, setStep] = useState<LandStep>('land')
  const [year, setYear] = useState(0)
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [slow, setSlow] = useState(false)
  const [tryNo, setTry] = useState(0)
  const head = useFocusHere<HTMLHeadingElement>(p.id)
  const place = f.site.landings[p.id]?.place ?? ''
  const inset = (s: LandStep): Inset => {
    if (small && innerHeight > innerWidth) return { top: 74, right: 0, bottom: s === 'ink' ? 190 : Math.max(innerHeight * 0.46, 24.6 * parseFloat(getComputedStyle(document.documentElement).fontSize)), left: 0 }
    // The land's own words, like which old map it is, sit at the bottom of the room it's given, so that ends above the bar.
    const bar = document.querySelector('nav.views, .row')?.getBoundingClientRect(), foot = bar?.height ? innerHeight - bar.top + 16 : 0
    return { top: 60, right: s === 'ink' ? 40 : Math.min(500, innerWidth - 64) + 64, bottom: s === 'ink' ? (small ? 170 : Math.max(170, foot + 150)) : Math.max(40, foot), left: 40 }
  }
  useEffect(() => {
    let gone = false, held = true, shown = 0
    onInset(inset('land'))
    setState('loading'); setStep('land'); setYear(0); setSlow(false); up.current = false
    const t = setTimeout(() => setSlow(true), 6000)
    loadLanding(f.site.parts.landing!).then(async (L) => {
      if (gone) return
      setWords(L.words(p.id))
      const l = L.open(host.current!, { person: p, base: f.site.parts.landing!.replace(/[^/]*$/, ''), inset: inset('land'), hold: true, reduced: still, quality: small ? 'low' : 'high', onStep: (s) => setStep(typeof s === 'string' ? s : s.step), onRise: () => risen.current(), onError: () => !gone && setState('bad') })
      land.current = l
      await Promise.all([l.ready, arrive()])
      if (gone) return
      held = false
      const from = still ? null : join()
      if (from) {
        // It starts as the flight's own last picture, so it's simply there: no fade, and nothing may come between these lines.
        host.current!.classList.add('joined')
        l.begin(from).catch(() => {}); onShown(true)
      } else { l.enter().catch(() => {}); shown = window.setTimeout(() => onShown(true), still ? 400 : 1300) }
      setState('ok')
    }).catch(() => !gone && setState('bad')).finally(() => clearTimeout(t))
    const hide = () => { if (!held) land.current?.pause(document.hidden) }
    document.addEventListener('visibilitychange', hide)
    return () => { gone = true; clearTimeout(t); clearTimeout(shown); document.removeEventListener('visibilitychange', hide); onShown(false); land.current?.close(); land.current = null }
  }, [p.id, tryNo])
  // Going back up: it climbs to where the flight left off, however you asked for it. Zooming all the way out has already climbed.
  const up = useRef(false)
  const risen = useRef(() => {}); risen.current = () => { up.current = true; if (gone) onRisen(); else onLeave() }
  useEffect(() => {
    if (!gone) { if (up.current) { up.current = false; land.current?.toLand() } return }
    if (!rise) return // told a moment later that this is a way back up, and not off to somebody else
    if (up.current || state !== 'ok' || !land.current) onRisen()
    else { up.current = true; land.current.rise() }
  }, [gone, rise])
  useEffect(() => { land.current?.setInset(inset(step)) }, [step, small])
  useEffect(() => { const f2 = () => { land.current?.setInset(inset(step)); if (!gone) onInset(inset('land')) }; addEventListener('resize', f2); return () => removeEventListener('resize', f2) }, [step, small, gone])
  const back = () => { if (step === 'land') onLeave(); else land.current?.back() }
  // The phone's Back goes one step at a time: the name, the page, the land, and then up. Each step down adds one to the history,
  // and coming up any other way takes them off again.
  const now = useRef<LandStep>('land'); now.current = step
  const inked = useRef(false); useEffect(() => { inked.current = step === 'ink' }, [step])
  useEffect(() => {
    if (gone || state !== 'ok') return
    const want = DEEP[step], have = deep()
    if (want > have) for (let n = have + 1; n <= want; n++) pushOver({ deep: n })
    else if (want < have) history.go(want - have)
  }, [step, gone, state])
  useEffect(() => {
    if (gone) return
    const f3 = () => { if (!location.hash.startsWith('#/home/')) return; const want = deep(); if (want < DEEP[now.current]) want === 1 ? land.current?.toPage() : land.current?.toLand() }
    addEventListener('popstate', f3); return () => removeEventListener('popstate', f3)
  }, [gone])
  useEffect(() => { if (gone || covered) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); back() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [step, gone, covered])

  const lines = (step === 'land' ? (year > 0.5 ? words?.landOlder : words?.land) : words?.card) ?? [], pics = picturesOf(p)
  return (
    <div class={`ground is-${step} ${state === 'ok' && !out ? 'on' : ''}${gone ? ' gone' : ''}`} inert={gone || undefined}>
      <div class="ground-host" ref={host} />
      {!gone && state === 'loading' && <p class="going pane" role="status">{slow ? `Still opening ${place}…` : `Going down to ${place}…`}</p>}
      {!gone && state === 'bad' && <div class="center-say pane" role="alert"><p>{place} didn’t open.</p><div class="acts"><button class="btn main" onClick={() => setTry(tryNo + 1)}>Try Again</button><button class="btn" onClick={onLeave}>Back</button></div></div>}
      {!gone && state !== 'bad' && <>
        <button class="btn back-btn" onClick={back}><Icon name={step === 'land' ? 'up' : 'back'} />Back</button>
        {step !== 'ink' && <GroundSheet ready={!!words} small={small} label={nameFor(f, p)} back={inked.current} ink={() => now.current === 'ink'}>
          <div class="sheet-scroll">
            <header class="who"><div><h2 ref={head} tabIndex={-1} class="dw-person" style={{ '--longest': longest(nameFor(f, p)) }}>{tidy(nameFor(f, p))}</h2><p class="dw-fact">{tidy(kinLine(f, p))}</p><Years p={p} /></div></header>
            {words && (step === 'page' || !!words.card?.length) && <div class="acts-of"><button class="act dw-fact" disabled={state !== 'ok'} onClick={() => (step === 'land' ? land.current?.toPage() : land.current?.toInk())}><span class="dw-link">{step === 'land' ? 'Record' : 'Find the Name'}</span></button></div>}
            {step === 'land' && words && words.maps.length > 1 && <fieldset class="map-years"><legend class="sr">Map</legend>{words.maps.map((m, i) => <label key={i}><input type="radio" name="map" checked={(year > 0.5 ? 1 : 0) === i} onChange={() => { setYear(i); land.current?.setYear(i) }} /><span>{m.tick ?? /\d{4}(?:[–-]\d{2,4}| and \d{4})?/.exec(m.text ?? '')?.[0].replace(/ and \d\d/, '–') ?? `Map ${i + 1}`}</span></label>)}</fieldset>}
            {lines.length > 0 && <div class="tolds">{lines.map((l, i) => <Told key={`${step} ${i}`} class="dw-caption" text={l.text} unsure={l.unsure} />)}</div>}
            <Known key={step} of={lines.map((l) => ({ when: '', text: lines.length > 1 ? l.text : '', source: l.source }))} pics={pics} onPicture={onPicture} />
          </div>
        </GroundSheet>}
        {step === 'ink' && words?.ink && <div class="reads pane" role="status"><b>{tidy(words.ink.title)}</b><p>{tidy(words.ink.note)}</p></div>}
        {state === 'ok' && <div class="zoom pane"><button class="icon-btn" onClick={() => land.current?.zoom(1.6)} aria-label="Closer"><Icon name="plus" /></button><button class="icon-btn" onClick={() => land.current?.zoom(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button></div>}
      </>}
    </div>
  )
}
