import { useEffect, useRef, useState } from 'preact/hooks'
import type { Family } from '../data/family.ts'
import { callThem, lifespan } from '../data/family.ts'
import type { Label, Person } from '../data/types.ts'
import type { Inset } from '../flight/types.ts'
import { loadLanding, type LandStep, type OnTheGround, type Words } from '../landing.ts'
import { Truth, tidy, useFocusHere } from './bits.tsx'
import { Icon } from './icons.tsx'

/** On the ground at somebody's place: the land, their page, and the ink of their name. One way back the whole time. */
export function Ground({ f, p, still, small, part, onLeave, onShown, showing, gone, out, arrive, onInset }: { f: Family; p: Person; still: boolean; small: boolean; part?: LandStep; gone: boolean; out: boolean; arrive(): Promise<unknown>; onInset(i: Inset): void; onLeave(): void; onShown(on: boolean): void; showing: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const land = useRef<OnTheGround | null>(null)
  const [words, setWords] = useState<Words | null>(null)
  const [step, setStep] = useState<LandStep>('land')
  const [year, setYear] = useState(0)
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [slow, setSlow] = useState(false)
  const [tryNo, setTry] = useState(0)
  const [more, setMore] = useState(false)
  const head = useFocusHere<HTMLHeadingElement>(p.id, !showing)
  const place = f.site.landings[p.id]?.place ?? ''
  const inset = (s: LandStep): Inset => {
    if (showing) return { top: 40, right: 40, bottom: (parseFloat(document.documentElement.style.getPropertyValue('--band')) || innerHeight * 0.28) + 24, left: 40 }
    if (small && innerHeight > innerWidth) return { top: 74, right: 0, bottom: s === 'ink' ? 190 : innerHeight * 0.46, left: 0 }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { top: 60, right: s === 'ink' ? 40 : Math.min(29 * rem, innerWidth * 0.44) + 1.25 * rem + 32, bottom: s === 'ink' ? 170 : 40, left: 40 }
  }
  useEffect(() => {
    let gone = false, held = false, shown = 0
    onInset(inset('land'))
    setState('loading'); setStep('land'); setYear(0); setSlow(false)
    const t = setTimeout(() => setSlow(true), 6000)
    loadLanding(f.site.parts.landing!).then(async (L) => {
      if (gone) return
      setWords(L.words(p.id))
      const l = L.open(host.current!, { person: p, base: f.site.parts.landing!.replace(/[^/]*$/, ''), inset: inset('land'), reduced: still, quality: small ? 'light' : 'full', onStep: (s) => setStep(typeof s === 'string' ? s : s.step), onRise: () => leave.current(), onError: () => !gone && setState('bad') })
      land.current = l
      await l.ready
      if (gone) return
      // The ground waits, ready and still, until the flight is over the town. Then one fades into the other.
      // Holding it cancels its own start, so it's told to come down once the flight is there.
      let there = false
      const come = arrive().then(() => { there = true })
      await new Promise((ok) => setTimeout(ok, 60))
      if (gone) return
      if (!there) {
        held = true; l.pause(true)
        await come
        if (gone) return
        held = false; l.pause(document.hidden); l.toLand()
      }
      setState('ok')
      shown = window.setTimeout(() => onShown(true), still ? 400 : 1300)
    }).catch(() => !gone && setState('bad')).finally(() => clearTimeout(t))
    const hide = () => land.current?.pause(document.hidden || held)
    document.addEventListener('visibilitychange', hide)
    return () => { gone = true; clearTimeout(t); clearTimeout(shown); document.removeEventListener('visibilitychange', hide); onShown(false); land.current?.close(); land.current = null }
  }, [p.id, tryNo])
  useEffect(() => { land.current?.setInset(inset(step)) }, [step, small, showing])
  useEffect(() => { const f2 = () => { land.current?.setInset(inset(step)); if (!gone) onInset(inset('land')) }; addEventListener('resize', f2); return () => removeEventListener('resize', f2) }, [step, small, gone])
  useEffect(() => { if (state !== 'ok' || !part) return; const l = land.current; part === 'ink' ? l?.toInk() : part === 'page' ? l?.toPage() : l?.toLand() }, [part, state])
  const leave = useRef(onLeave); leave.current = onLeave
  const back = () => { if (step === 'land') onLeave(); else land.current?.back() }
  useEffect(() => { if (showing || gone) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); back() } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [step, showing, gone])

  const lines = words ? (step === 'land' ? [...(year > 0.5 ? words.landOlder ?? [] : words.land), words.maps[year > 0.5 ? 1 : 0], words.drawing].filter(Boolean) : words.card ?? []) as { label: string; text: string; source: string }[] : []
  return (
    <div class={`ground is-${step} ${state === 'ok' && !out ? 'on' : ''}${gone ? ' gone' : ''}`} inert={gone || undefined}>
      <div class="ground-host" ref={host} />
      {!gone && state === 'loading' && <p class="going pane" role="status">{slow ? `Still getting the maps of ${place}…` : `Going down to ${place}…`}</p>}
      {!gone && state === 'bad' && <div class="center-say pane" role="alert"><p>The ground at {place} didn’t load.</p><div class="acts"><button class="btn main" onClick={() => setTry(tryNo + 1)}>Try again</button><button class="btn" onClick={onLeave}>Go back</button></div></div>}
      {!gone && state !== 'bad' && !showing && <>
        <button class="btn back-btn" onClick={back}><Icon name={step === 'land' ? 'up' : 'back'} />{step === 'land' ? 'Back up' : step === 'page' ? 'Back to the land' : 'The whole page'}</button>
        {step !== 'ink' && words && <section class={`sheet pane ground-sheet${more ? ' full' : ''}`} aria-label={callThem(p)}>
          {small && <button class="grip" onClick={() => setMore(!more)} aria-expanded={more} aria-label={more ? 'Show less' : 'Show more'}><i /></button>}
          <div class="sheet-head"><header class="who"><div><h2 ref={head} tabIndex={-1}>{p.name.full}</h2><p class="who-is">{f.relation(p)}</p><p class="years">{lifespan(p)}</p></div></header></div>
          <div class="acts">{step === 'land' ? words?.card?.length ? <button class="btn main" disabled={state !== 'ok'} onClick={() => land.current?.toPage()}><Icon name="page" />See the page with the name</button> : null : <button class="btn main" onClick={() => land.current?.toInk()}>Go to the name</button>}</div>
          <div class="sheet-scroll">
            {step === 'land' && words && words.maps.length > 1 && <fieldset class="seg wide"><legend>The map under you</legend>{words.maps.map((m, i) => <label key={i}><input type="radio" name="map" checked={(year > 0.5 ? 1 : 0) === i} onChange={() => { setYear(i); land.current?.setYear(i) }} /><span>{(m as any).tick ?? /\d{4}(?:[–-]\d{2,4}| and \d{4})?/.exec(m.text)?.[0].replace(/ and \d\d/, '–') ?? `Map ${i + 1}`}</span></label>)}</fieldset>}
            <ul class="life ground-lines">{lines.map((l, i) => <li key={i}><div><p>{tidy(l.text)}</p>{['Record', 'Drawing', 'Photo', 'From the time'].includes(l.label) ? <span class="truth t-tree"><i aria-hidden="true" />{l.label}</span> : <Truth label={l.label.replace('’', "'") as Label} />}{l.source && <span class="src">{tidy(l.source)}</span>}</div></li>)}</ul>
            {step === 'page' && words?.credit && <p class="note">{words.credit}</p>}
          </div>
        </section>}
        {step === 'ink' && words?.ink && <div class="reads pane" role="status"><b>{tidy(words.ink.title)}</b><p>{tidy(words.ink.note)}</p></div>}
        {state === 'ok' && <div class="zoom pane"><button class="icon-btn" onClick={() => land.current?.zoom(1.6)} aria-label="Closer"><Icon name="plus" /></button><button class="icon-btn" onClick={() => land.current?.zoom(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button></div>}
      </>}
    </div>
  )
}
