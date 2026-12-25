import type { ComponentChildren } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { callThem, lifespan } from '../data/family.ts'
import type { Label, Person } from '../data/types.ts'
import type { Inset } from '../flight/types.ts'
import { loadLanding, type LandStep, type OnTheGround, type Words } from '../landing.ts'
import { Truth, tidy, useFocusHere } from './bits.tsx'
import { Icon } from './icons.tsx'
import { Grip, edge, usePull } from './sheet.tsx'

const DEEP: Record<LandStep, number> = { land: 0, page: 1, ink: 2 }
const deep = (): number => history.state?.deep ?? 0

/** The words on the ground, in the same sheet a person has. It moves the same way, and it leaves only for the ink, which it would cover. */
function GroundSheet({ small, label, ready, back, ink, children }: { small: boolean; label: string; /** Its words are here. Until then it has the name. */ ready: boolean; /** Coming back from the ink */ back: boolean; ink(): boolean; children: ComponentChildren }) {
  const { box, full, go, on } = usePull({ small, enter: back, quit: ink })
  useLayoutEffect(() => { const e = box.current!; if (!ready || !e.style.minHeight) return; const was = e.offsetHeight; e.style.minHeight = ''; edge(e, was) }, [ready])
  return <section ref={box} class={`sheet pane ground-sheet${full ? ' full' : ''}`} aria-label={label} {...on}>{small && <Grip full={full} go={go} />}{children}</section>
}

/**
 * On the ground at somebody's place: the land, their page, and the ink of their name. One way back the whole time.
 * `join` hands over the flight's canvas once it's low over the town, or null when the ground has to open by itself.
 */
export function Ground({ f, p, still, small, part, onLeave, onShown, onRisen, showing, gone, rise, out, arrive, join, onInset }: { f: Family; p: Person; still: boolean; small: boolean; part?: LandStep; gone: boolean; rise: boolean; out: boolean; arrive(): Promise<unknown>; join(): { canvas: HTMLCanvasElement; flight: unknown } | null; onRisen(): void; onInset(i: Inset): void; onLeave(): void; onShown(on: boolean): void; showing: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const land = useRef<OnTheGround | null>(null)
  const [words, setWords] = useState<Words | null>(null)
  const [step, setStep] = useState<LandStep>('land')
  const [year, setYear] = useState(0)
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [slow, setSlow] = useState(false)
  const [tryNo, setTry] = useState(0)
  const head = useFocusHere<HTMLHeadingElement>(p.id, !showing)
  const place = f.site.landings[p.id]?.place ?? ''
  const inset = (s: LandStep): Inset => {
    if (showing) return { top: 40, right: 40, bottom: (parseFloat(document.documentElement.style.getPropertyValue('--band')) || innerHeight * 0.28) + 24, left: 40 }
    if (small && innerHeight > innerWidth) return { top: 74, right: 0, bottom: s === 'ink' ? 190 : Math.max(innerHeight * 0.46, 24.6 * parseFloat(getComputedStyle(document.documentElement).fontSize)), left: 0 }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { top: 60, right: s === 'ink' ? 40 : Math.min(29 * rem, innerWidth * 0.44) + 1.25 * rem + 32, bottom: s === 'ink' ? 170 : 40, left: 40 }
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
  useEffect(() => { land.current?.setInset(inset(step)) }, [step, small, showing])
  useEffect(() => { const f2 = () => { land.current?.setInset(inset(step)); if (!gone) onInset(inset('land')) }; addEventListener('resize', f2); return () => removeEventListener('resize', f2) }, [step, small, gone])
  useEffect(() => { if (state !== 'ok' || !part) return; const l = land.current; part === 'ink' ? l?.toInk() : part === 'page' ? l?.toPage() : l?.toLand() }, [part, state])
  const back = () => { if (step === 'land') onLeave(); else land.current?.back() }
  // The phone's Back goes one step at a time: the name, the page, the land, and then up. Each step down adds one to the history,
  // and coming up any other way takes them off again.
  const now = useRef<LandStep>('land'); now.current = step
  const inked = useRef(false); useEffect(() => { inked.current = step === 'ink' }, [step])
  useEffect(() => {
    if (showing || gone || state !== 'ok') return
    const want = DEEP[step], have = deep()
    if (want > have) for (let n = have + 1; n <= want; n++) history.pushState({ deep: n }, '')
    else if (want < have) history.go(want - have)
  }, [step, showing, gone, state])
  useEffect(() => {
    if (showing || gone) return
    const f3 = () => { if (!location.hash.startsWith('#/home/')) return; const want = deep(); if (want < DEEP[now.current]) want === 1 ? land.current?.toPage() : land.current?.toLand() }
    addEventListener('popstate', f3); return () => removeEventListener('popstate', f3)
  }, [showing, gone])
  useEffect(() => { if (showing || gone) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); back() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [step, showing, gone])

  const lines = words ? (step === 'land' ? [...(year > 0.5 ? words.landOlder ?? [] : words.land), words.maps[year > 0.5 ? 1 : 0], words.drawing].filter(Boolean) : words.card ?? []) as { label: string; text: string; source: string }[] : []
  return (
    <div class={`ground is-${step} ${state === 'ok' && !out ? 'on' : ''}${gone ? ' gone' : ''}`} inert={gone || undefined}>
      <div class="ground-host" ref={host} />
      {!gone && state === 'loading' && <p class="going pane" role="status">{slow ? `Still getting the maps of ${place}…` : `Going down to ${place}…`}</p>}
      {!gone && state === 'bad' && <div class="center-say pane" role="alert"><p>The ground at {place} didn’t load.</p><div class="acts"><button class="btn main" onClick={() => setTry(tryNo + 1)}>Try again</button><button class="btn" onClick={onLeave}>Go back</button></div></div>}
      {!gone && state !== 'bad' && !showing && <>
        <button class="btn back-btn" onClick={back}><Icon name={step === 'land' ? 'up' : 'back'} />{step === 'land' ? 'Back up' : step === 'page' ? 'Back to the land' : 'The whole page'}</button>
        {step !== 'ink' && <GroundSheet ready={!!words} small={small} label={callThem(p)} back={inked.current} ink={() => now.current === 'ink'}>
          <div class="sheet-head"><header class="who"><div><h2 ref={head} tabIndex={-1}>{tidy(p.name.full)}</h2><p class="who-is">{tidy(f.relation(p))}</p><p class="years">{lifespan(p)}</p></div></header></div>
          {words && <div class="acts">{step === 'land' ? words?.card?.length ? <button class="btn main" disabled={state !== 'ok'} onClick={() => land.current?.toPage()}><Icon name="page" />See the page with the name</button> : null : <button class="btn main" onClick={() => land.current?.toInk()}>Go to the name</button>}</div>}
          {words && <div class="sheet-scroll">
            {step === 'land' && words && words.maps.length > 1 && <fieldset class="seg wide"><legend>The map under you</legend>{words.maps.map((m, i) => <label key={i}><input type="radio" name="map" checked={(year > 0.5 ? 1 : 0) === i} onChange={() => { setYear(i); land.current?.setYear(i) }} /><span>{(m as any).tick ?? /\d{4}(?:[–-]\d{2,4}| and \d{4})?/.exec(m.text)?.[0].replace(/ and \d\d/, '–') ?? `Map ${i + 1}`}</span></label>)}</fieldset>}
            <ul class="life ground-lines">{lines.map((l, i) => <li key={i}><div><p>{tidy(l.text)}</p>{['Record', 'Drawing', 'Photo', 'From the time'].includes(l.label) ? <span class="truth t-tree"><i aria-hidden="true" />{l.label}</span> : <Truth label={l.label.replace('’', "'") as Label} />}{l.source && <span class="src">{tidy(l.source)}</span>}</div></li>)}</ul>
            {step === 'page' && words?.credit && <p class="note">{words.credit}</p>}
          </div>}
        </GroundSheet>}
        {step === 'ink' && words?.ink && <div class="reads pane" role="status"><b>{tidy(words.ink.title)}</b><p>{tidy(words.ink.note)}</p></div>}
        {state === 'ok' && <div class="zoom pane"><button class="icon-btn" onClick={() => land.current?.zoom(1.6)} aria-label="Closer"><Icon name="plus" /></button><button class="icon-btn" onClick={() => land.current?.zoom(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button></div>}
      </>}
    </div>
  )
}
