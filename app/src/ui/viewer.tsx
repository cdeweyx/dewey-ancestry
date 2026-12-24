import { useEffect, useRef, useState } from 'preact/hooks'
import type { Picture as Pic } from '../data/types.ts'
import { altFor, picName, tidy, trapTab, useFocusHere } from './bits.tsx'
import { Icon } from './icons.tsx'

interface View { k: number; x: number; y: number } // k = 1 fits the whole picture. x and y are the middle, 0 to 1
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** One picture or page, big. Drag, pinch, scroll, keys or buttons, and one press to the part worth reading. */
export function Viewer({ list, start, still, showing = false, onClose }: { list: Pic[]; start: number; still: boolean; showing?: boolean; onClose(): void }) {
  const [i, setI] = useState(start)
  const pic = list[i]
  const stage = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const v = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const goal = useRef<View>({ k: 1, x: 0.5, y: 0.5 })
  const raf = useRef(0)
  const [state, setState] = useState<'loading' | 'ok' | 'bad'>('loading')
  const [close, setClose] = useState(false)
  const head = useFocusHere<HTMLHeadingElement>(null)

  const fit = () => { const s = stage.current; const w = s?.clientWidth || 1, h = s?.clientHeight || 1; const k = Math.min(w / pic.width, h / pic.height, pic.width < 1600 ? 1 : 9); return { w, h, pw: pic.width * k, ph: pic.height * k } }
  // A small scan never gets bigger than it is: the ink would only turn to mush.
  const most = () => (pic.width < 1600 ? Math.max(1, pic.width / fit().pw) : Math.max(3, (pic.width / fit().pw) * 1.6))
  const hold = (g: View): View => {
    const { w, h, pw, ph } = fit(); const k = clamp(g.k, 1, most())
    const half = (box: number, size: number) => Math.min(0.5, box / (size * k) / 2)
    return { k, x: clamp(g.x, half(w, pw), 1 - half(w, pw)), y: clamp(g.y, half(h, ph), 1 - half(h, ph)) }
  }
  const paint = () => { const e = img.current; if (!e || !stage.current) return; const { w, h, pw, ph } = fit(), { k, x, y } = v.current; e.style.width = `${pw}px`; e.style.height = `${ph}px`; e.style.transform = `translate(${w / 2 - x * pw * k}px,${h / 2 - y * ph * k}px) scale(${k})` }
  const run = () => {
    cancelAnimationFrame(raf.current)
    const tick = () => {
      const a = v.current, b = goal.current, t = still ? 1 : 0.16
      v.current = { k: a.k * Math.pow(b.k / a.k, t), x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      const done = Math.abs(b.k / a.k - 1) < 0.002 && Math.hypot(b.x - a.x, b.y - a.y) < 0.0005
      if (done) v.current = { ...b }
      paint()
      if (!done) raf.current = requestAnimationFrame(tick)
    }
    tick(); setClose(goal.current.k > 1.4)
  }
  const to = (g: View) => { goal.current = hold(g); run() }
  const zoomAt = (f: number, cx?: number, cy?: number) => {
    const { w, h, pw, ph } = fit(), g = goal.current, k = clamp(g.k * f, 1, most())
    const ox = (cx ?? w / 2) - w / 2, oy = (cy ?? h / 2) - h / 2
    to({ k, x: g.x + (ox / pw) * (1 / g.k - 1 / k), y: g.y + (oy / ph) * (1 / g.k - 1 / k) })
  }
  const whole = () => to({ k: 1, x: 0.5, y: 0.5 })
  const part = () => { if (!pic.zoom) return; const [x, y, zw, zh] = pic.zoom, { w, h, pw, ph } = fit(); to({ k: Math.min(w / (zw * pw), h / (zh * ph)) * 0.72, x: x + zw / 2, y: y + zh / 2 }) }

  useEffect(() => { setState('loading'); v.current = goal.current = { k: 1, x: 0.5, y: 0.5 }; setClose(false); paint() }, [i])
  // On the big screen nobody is at the controls, so once the room has seen the whole page we move in to the words that matter.
  useEffect(() => { if (!showing || state !== 'ok' || !pic.zoom) return; const t = setTimeout(part, 2600); return () => clearTimeout(t) }, [showing, state, i])
  useEffect(() => { const o = new ResizeObserver(() => { goal.current = hold(goal.current); v.current = goal.current; paint() }); o.observe(stage.current!); return () => { o.disconnect(); cancelAnimationFrame(raf.current) } }, [i])
  useEffect(() => {
    const s = stage.current!, fingers = new Map<number, [number, number]>(); let gap = 0, moved = 0, last = 0
    const stop = new AbortController(), o = { signal: stop.signal, passive: false }
    const xy = (e: PointerEvent): [number, number] => { const b = s.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
    s.addEventListener('wheel', (e) => { e.preventDefault(); const b = s.getBoundingClientRect(); zoomAt(Math.exp(-clamp(e.deltaY, -80, 80) * (e.ctrlKey ? 0.012 : 0.004)), e.clientX - b.left, e.clientY - b.top) }, o)
    s.addEventListener('pointerdown', (e) => { s.setPointerCapture(e.pointerId); fingers.set(e.pointerId, xy(e)); gap = 0; if (fingers.size === 1) moved = 0 }, o)
    s.addEventListener('pointermove', (e) => {
      const was = fingers.get(e.pointerId); if (!was) return
      const at = xy(e); moved += Math.hypot(at[0] - was[0], at[1] - was[1]); fingers.set(e.pointerId, at)
      const { pw, ph } = fit(), g = goal.current
      if (fingers.size === 1) { goal.current = hold({ k: g.k, x: g.x - (at[0] - was[0]) / (pw * g.k), y: g.y - (at[1] - was[1]) / (ph * g.k) }); v.current = { ...goal.current }; cancelAnimationFrame(raf.current); paint() }
      else if (fingers.size === 2) { const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) { zoomAt(now / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); v.current = { ...goal.current }; paint() } gap = now }
    }, o)
    const up = (e: PointerEvent) => { if (!fingers.delete(e.pointerId)) return; gap = 0; if (moved < 8 && !fingers.size && e.type === 'pointerup') { if (e.timeStamp - last < 320) { const [x, y] = xy(e); goal.current.k > 1.4 ? whole() : zoomAt(3, x, y); last = 0 } else last = e.timeStamp } }
    s.addEventListener('pointerup', up, o); s.addEventListener('pointercancel', up, o)
    return () => stop.abort()
  }, [i])

  const key = (e: KeyboardEvent) => {
    trapTab(e)
    if (e.key === 'Escape') { e.stopPropagation(); if (goal.current.k > 1.05) whole(); else onClose(); return }
    const g = goal.current, s = 0.12 / g.k
    if (e.key === '+' || e.key === '=') zoomAt(1.5); else if (e.key === '-') zoomAt(1 / 1.5)
    else if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      if (g.k <= 1.05 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return step(e.key === 'ArrowRight' ? 1 : -1)
      to({ k: g.k, x: g.x + (e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0), y: g.y + (e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0) })
    }
  }
  const step = (d: number) => setI((n) => clamp(n + d, 0, list.length - 1))
  return (
    <div class="viewer" role="dialog" aria-modal="true" aria-label={picName(pic)} onKeyDown={key}>
      <div class="viewer-stage" ref={stage}>
        <img key={pic.id} ref={img} class={state} alt={altFor(pic)} src={pic.sizes[pic.sizes.length - 1].src} draggable={false} onLoad={() => { setState('ok'); paint() }} onError={() => setState('bad')} />
        {state === 'loading' && <p class="viewer-say">Opening…</p>}
        {state === 'bad' && <p class="viewer-say">This picture didn’t load. Close it and try again.</p>}
      </div>
      <div class="viewer-foot">
        <div class="viewer-words">
          <h2 ref={head} tabIndex={-1}>{close && pic.reads ? `Reads: ${pic.reads}` : picName(pic)}</h2>
          <p><b class="kind">{pic.kind}{pic.label ? `, ${tidy(pic.label).toLowerCase()}` : ''}</b>{pic.year ? ` ${pic.about ? 'About ' : ''}${pic.year}. ` : ' '}{pic.title || pic.caption.length >= 60 ? tidy(pic.caption) : ''}{pic.kind === 'From the time' && pic.source ? <span class="src">{tidy(pic.source)}</span> : null}</p>
          {(pic.source || pic.why || pic.missing) && <details><summary>How we know</summary><p>{[pic.why, pic.missing, pic.source && `From: ${pic.source}`].filter(Boolean).map((s) => tidy(s as string).replace(/([^.?!])$/, '$1.')).join(' ')}</p></details>}
        </div>
        <div class="viewer-acts">
          {pic.zoom && !close && <button class="btn main" onClick={part}>Go to the name</button>}
          {close && <button class="btn main" onClick={whole}>The whole {pic.kind === 'Record' ? 'page' : 'picture'}</button>}
          <button class="icon-btn" onClick={() => zoomAt(1 / 1.6)} aria-label="Farther"><Icon name="minus" /></button>
          <button class="icon-btn" onClick={() => zoomAt(1.6)} aria-label="Closer"><Icon name="plus" /></button>
          {list.length > 1 && <><button class="icon-btn" onClick={() => step(-1)} disabled={i === 0} aria-label="The one before"><Icon name="back" /></button><button class="icon-btn" onClick={() => step(1)} disabled={i === list.length - 1} aria-label="The next one"><Icon name="next" /></button></>}
        </div>
      </div>
      <button class="btn viewer-x" onClick={onClose}><Icon name="close" />Close</button>
    </div>
  )
}
