import { useEffect, useRef, useState } from 'preact/hooks'
import type { Label, Picture as Pic } from '../data/types.ts'
import { Truth, altFor, picName, tidy, trapTab, useFocusHere } from './bits.tsx'
import { Icon } from './icons.tsx'

interface View { k: number; x: number; y: number } // k = 1 fits the whole picture. x and y are the middle, 0 to 1
/** The biggest copy, except on a phone, where a page 1,600 wide is already sharper than the screen and a bigger one costs too much memory. */
const bigEnough = (p: Pic) => (Math.min(innerWidth, innerHeight) < 600 && p.sizes.find((s) => s.w >= 1600)) || p.sizes[p.sizes.length - 1]
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** One picture or page, big. Drag, pinch, scroll, keys or buttons, and one press to the part worth reading. */
export function Viewer({ list, start, still: stillAll, showing = false, onClose }: { list: Pic[]; start: number; still: boolean; showing?: boolean; onClose(): void }) {
  const [i, setI] = useState(start)
  const pic = list[i]
  const still = stillAll || !!pic.calm
  const stage = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const v = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const goal = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const raf = useRef(0)
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [close, setClose] = useState(false)
  const [long, setLong] = useState(false)
  const head = useFocusHere<HTMLHeadingElement>(null)

  // Small scans have a width they shouldn't go past. On a sharp screen they start a little under it, so they stay crisp.
  const most1 = pic.max ?? (pic.width < 1600 ? pic.width : 0)
  const fit = () => { const s = stage.current; const w = s?.clientWidth || 1, h = s?.clientHeight || 1; const k = Math.min(w / pic.width, h / pic.height, most1 ? (most1 / pic.width) * (devicePixelRatio > 1 && most1 < 800 ? 0.8 : 1) : 9); return { w, h, pw: pic.width * k, ph: pic.height * k } }
  // A small scan never gets bigger than it is: the ink would only turn to mush.
  const most = () => (most1 ? Math.max(1, most1 / fit().pw) : Math.max(3, (pic.width / fit().pw) * 1.6))
  const hold = (g: View): View => {
    const { w, h, pw, ph } = fit(); const k = clamp(g.k, 1, most())
    const half = (box: number, size: number) => Math.min(0.5, box / (size * k) / 2)
    return { k, x: clamp(g.x, half(w, pw), 1 - half(w, pw)), y: clamp(g.y, half(h, ph), 1 - half(h, ph)) }
  }
  const paint = () => { const e = img.current; if (!e || !stage.current) return; const { w, h, pw, ph } = fit(), { k, x, y } = v.current; e.style.width = `${pw}px`; e.style.height = `${ph}px`; e.style.transform = `translate(${w / 2 - x * pw * k}px,${h / 2 - y * ph * k}px) scale(${k})` }
  const run = (slow = false) => {
    cancelAnimationFrame(raf.current)
    const tick = () => {
      const a = v.current, b = goal.current, t = still ? 1 : slow ? 0.055 : 0.16
      v.current = { k: a.k * Math.pow(b.k / a.k, t), x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      const done = Math.abs(b.k / a.k - 1) < 0.002 && Math.hypot(b.x - a.x, b.y - a.y) < 0.0005
      if (done) v.current = { ...b }
      paint()
      if (!done) raf.current = requestAnimationFrame(tick)
    }
    tick(); setClose(goal.current.k > 1.25)
  }
  const to = (g: View, slow = false) => { goal.current = hold(g); run(slow) }
  const zoomAt = (f: number, cx?: number, cy?: number) => {
    const { w, h, pw, ph } = fit(), g = goal.current, k = clamp(g.k * f, 1, most())
    const ox = (cx ?? w / 2) - w / 2, oy = (cy ?? h / 2) - h / 2
    to({ k, x: g.x + (ox / pw) * (1 / g.k - 1 / k), y: g.y + (oy / ph) * (1 / g.k - 1 / k) })
  }
  const onLine = useRef(false) // still where "Go to the line" left it, so it stays there when the words below grow
  const whole = () => to({ k: 1, x: 0.5, y: 0.5 }, true)
  // On a phone held upright a wide strip fits as an unreadable ribbon, so it opens close up, at its left end, ready to drag along.
  const ribbon = () => { const { w, h, ph, pw } = fit(); return !pic.zoom && !pic.calm && h > w * 0.7 && pw / ph > 2 && ph < h * 0.4 }
  const read = (): View => { const { h, ph } = fit(); return hold({ k: clamp((h * 0.62) / ph, 1, 2), x: 0, y: 0.5 }) }
  // Where the line is. On a phone held upright it comes in at least twice as close, from the line's left end. `null` when moving would hardly show.
  const line = (): View | null => {
    if (!pic.zoom) return null
    const [x, y, zw, zh] = pic.zoom, { w, h, pw, ph } = fit(), k = Math.min(w / (zw * pw), h / (zh * ph)) * 0.86, near = Math.min(2, most())
    if (h > w * 0.7 && w < 700 && k < near) return { k: near, x: x + w / (pw * near) / 2, y: y + zh / 2 }
    return Math.min(k, most()) > 1.3 ? { k, x: x + zw / 2, y: y + zh / 2 } : null
  }
  const part = () => { const g = line(); if (g) { to(g, true); onLine.current = true } }

  // A picture the browser already has can finish before this runs, so ask instead of waiting for a load that's been and gone.
  useEffect(() => { const e = img.current; setState(e?.complete && e.naturalWidth ? 'ok' : 'loading'); v.current = goal.current = { k: 1, x: 0.5, y: 0.5 }; setClose(false); onLine.current = false; paint() }, [i])
  useEffect(() => { if (state !== 'ok') return; const r = ribbon(); setLong(r); if (r) { v.current = goal.current = read(); paint(); setClose(true) } }, [state, i])
  // On the big screen nobody is at the controls, so once the room has seen the whole page we move in to the words that matter.
  useEffect(() => { if (!showing || state !== 'ok' || !pic.zoom) return; const t = setTimeout(part, 2600); return () => clearTimeout(t) }, [showing, state, i])
  useEffect(() => { const o = new ResizeObserver(() => { goal.current = (goal.current.k > 1 && onLine.current && line()) ? hold(line()!) : hold(goal.current); v.current = goal.current; paint() }); o.observe(stage.current!); return () => { o.disconnect(); cancelAnimationFrame(raf.current) } }, [i])
  useEffect(() => {
    const s = stage.current!, fingers = new Map<number, [number, number]>(); let gap = 0, moved = 0, last = 0, from: [number, number] = [0, 0], alone = true
    const stop = new AbortController(), o = { signal: stop.signal, passive: false }
    const xy = (e: PointerEvent): [number, number] => { const b = s.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
    s.addEventListener('wheel', (e) => { e.preventDefault(); const b = s.getBoundingClientRect(); zoomAt(Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.012 : 0.004)), e.clientX - b.left, e.clientY - b.top) }, o)
    s.addEventListener('pointerdown', (e) => { s.setPointerCapture(e.pointerId); fingers.set(e.pointerId, xy(e)); gap = 0; onLine.current = false; if (fingers.size === 1) { moved = 0; from = xy(e); alone = true } else alone = false }, o)
    s.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId); if (!was) return
      const at = xy(e); moved += Math.hypot(at[0] - was[0], at[1] - was[1]); fingers.set(e.pointerId, at)
      const { pw, ph } = fit(), g = goal.current
      if (fingers.size === 1) { goal.current = hold({ k: g.k, x: g.x - (at[0] - was[0]) / (pw * g.k), y: g.y - (at[1] - was[1]) / (ph * g.k) }); v.current = { ...goal.current }; cancelAnimationFrame(raf.current); paint() }
      else if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { zoomAt(now / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); v.current = { ...goal.current }; paint() } gap = now }
    }, o)
    const up = (e: PointerEvent) => { if (!fingers.delete(e.pointerId)) return; gap = 0
      // With the whole picture in view, a sideways swipe goes to the next one.
      const [dx, dy] = [xy(e)[0] - from[0], xy(e)[1] - from[1]]
      if (alone && !fingers.size && e.type === 'pointerup' && goal.current.k <= 1.05 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.6) { if (!showing) step(dx < 0 ? 1 : -1); return }
      if (moved < 8 && !fingers.size && e.type === 'pointerup') { if (e.timeStamp - last < 320) { const [x, y] = xy(e); goal.current.k > 1.4 ? whole() : zoomAt(3, x, y); last = 0 } else last = e.timeStamp } }
    s.addEventListener('pointerup', up, o); s.addEventListener('pointercancel', up, o)
    return () => stop.abort()
  }, [i])

  const key = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); if (goal.current.k > 1.05) whole(); else onClose(); return }
    const g = goal.current, s = 0.12 / g.k
    if (e.key === '+' || e.key === '=') zoomAt(1.5); else if (e.key === '-') zoomAt(1 / 1.5)
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      if (g.k <= 1.05 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return step(e.key === 'ArrowRight' ? 1 : -1)
      to({ k: g.k, x: g.x + (e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0), y: g.y + (e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0) })
    }
  }
  // Keys work wherever the focus is, even after a button that had it goes away.
  const keys = useRef(key); keys.current = key
  useEffect(() => { if (showing) return; const k = (e: KeyboardEvent) => keys.current(e); addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [showing])
  const step = (d: number) => setI((n) => clamp(n + d, 0, list.length - 1))
  return (
    <div class="viewer" role="dialog" aria-modal="true" aria-label={picName(pic)} onKeyDown={trapTab}>
      <div class="viewer-stage" ref={stage}>
        <img key={pic.id} ref={img} class={`${state}${most1 && !pic.calm && pic.kind !== 'From the time' ? ' print' : ''}`} alt={altFor(pic)} src={bigEnough(pic).src} draggable={false} onLoad={() => { setState('ok'); paint() }} onError={() => setState('bad')} />
        {long && close && !showing && <p class="viewer-drag pane">Drag sideways to read it</p>}
        {state === 'loading' && <p class="viewer-say">Opening…</p>}
        {state === 'bad' && <p class="viewer-say">This picture didn’t load. Close it and try again.</p>}
      </div>
      <div class="viewer-foot">
        <div class="viewer-words">
          <h2 ref={head} tabIndex={-1}>{close && !long && pic.reads ? `Reads: ${pic.reads}` : picName(pic)}</h2>
          <p>{!pic.calm && <b class="kind">{pic.kind}</b>}{pic.year && !picName(pic).includes(String(pic.year)) ? ` ${pic.about ? 'About ' : ''}${pic.year}.` : ''} {pic.title || pic.caption.length >= 60 ? tidy(pic.caption) : ''}</p>
          <p class="viewer-from">{pic.label && pic.label !== pic.kind && (['On record', 'Probably', 'Family story'].includes(pic.label) ? <Truth label={pic.label as Label} /> : <span class="truth t-unknown"><i aria-hidden="true" />{tidy(pic.label)}</span>)}{pic.source && (pic.url ? <a href={pic.url} target="_blank" rel="noreferrer">{tidy(pic.source)}</a> : <span>{tidy(pic.source)}</span>)}</p>
          {(pic.why || pic.missing) && <details><summary>How we know</summary>{pic.why && <p>{tidy(pic.why)}</p>}{pic.missing && <p><b>Still open.</b> {tidy(pic.missing)}</p>}</details>}
        </div>
        <div class="viewer-acts">
          {/* One button that changes its words, so the keyboard doesn't lose its place when it's pressed. */}
          {(close || line()) && <button class="btn main" onClick={close ? whole : part}>{close ? 'See all of it' : 'Go to the line'}</button>}
          <button class="icon-btn" onClick={() => zoomAt(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button>
          <button class="icon-btn" onClick={() => zoomAt(1.6)} aria-label="Closer"><Icon name="plus" /></button>
          {list.length > 1 && <><button class="icon-btn" onClick={() => step(-1)} disabled={i === 0} aria-label="The one before"><Icon name="back" /></button><button class="icon-btn" onClick={() => step(1)} disabled={i === list.length - 1} aria-label="The next one"><Icon name="next" /></button></>}
        </div>
      </div>
      <button class="btn viewer-x" onClick={onClose}><Icon name="close" />Close</button>
    </div>
  )
}
