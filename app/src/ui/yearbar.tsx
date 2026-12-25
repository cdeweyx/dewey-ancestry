import { useLayoutEffect, useRef, useState } from 'preact/hooks'

const NOW = 2026
/** The years, as a bar you slide. Across the bottom on a computer, up the right edge on a phone, where forward is up. */
export function YearBar({ first, year, onYear, upright, even = false }: { /** Every century, and today, the same step apart */ even?: boolean; first: number; year: number; onYear(y: number, live: boolean): void; upright: boolean }) {
  const start = Math.floor(first / 100) * 100
  const bar = useRef<HTMLDivElement>(null)
  const [hand, setHand] = useState<number | null>(null)
  const ticks = [NOW, ...Array.from({ length: Math.floor((1900 - start) / 100) + 1 }, (_, i) => 1900 - i * 100)]
  // Evenly, the last step is 1900 to today and it's as long as a century.
  const steps = ticks.length - 1, part = (y: number) => { const c = Math.min(NOW, Math.max(start, y)); return even ? (c <= 1900 ? (c - start) / 100 : steps - 1 + (c - 1900) / (NOW - 1900)) / steps : (c - start) / (NOW - start) }
  const yearAt = (t: number) => { const k = t * steps; return even ? (k <= steps - 1 ? start + k * 100 : 1900 + (k - steps + 1) * (NOW - 1900)) : start + t * (NOW - start) }
  const at = (y: number) => part(y) * 100
  const shown = Math.round(hand ?? year)
  const from = (e: PointerEvent) => { const b = bar.current!.getBoundingClientRect(); const t = upright ? (e.clientY - b.top) / b.height : (e.clientX - b.left) / b.width; return Math.round(yearAt(Math.min(1, Math.max(0, t)))) }
  const last = useRef(0)
  const down = (e: PointerEvent) => { bar.current!.setPointerCapture(e.pointerId); const y = from(e); setHand(y); onYear(y, false) }
  const move = (e: PointerEvent) => { if (hand === null) return; const y = from(e); setHand(y); if (e.timeStamp - last.current > 60) { last.current = e.timeStamp; onYear(y, true) } }
  const up = (e: PointerEvent) => { if (hand === null) return; onYear(from(e), true); setHand(null) }
  const key = (e: KeyboardEvent) => {
    const d = ({ ArrowLeft: -10, ArrowUp: -10, ArrowRight: 10, ArrowDown: 10, PageUp: -50, PageDown: 50 } as Record<string, number>)[e.key]
    const y = d ? shown + d : e.key === 'Home' ? start : e.key === 'End' ? NOW : null
    if (y === null) return
    e.preventDefault(); e.stopPropagation(); onYear(Math.min(NOW, Math.max(start, y)), false)
  }
  // The flight paints the old bar's glass, and needs its real corner in px at every size of window and text.
  const box = useRef<HTMLDivElement>(null)
  const [clear, setClear] = useState(upright ? 40 : 80) // how many years the bead covers to each side, so a number never shows half behind it
  useLayoutEffect(() => { const e = box.current!, tell = () => { if (!even) e.dataset.g = `${Math.min(e.offsetWidth, e.offsetHeight) / 2},.7,.42`; setClear(((upright ? 1.9 : 4.3) * parseFloat(getComputedStyle(document.documentElement).fontSize) * (NOW - start)) / Math.max(1, upright ? bar.current!.offsetHeight : bar.current!.offsetWidth)) }; tell(); const o = new ResizeObserver(tell); o.observe(e); return () => o.disconnect() }, [upright, even])
  const word = shown >= 2000 ? 'Today' : String(shown)
  return (
    <div class={`years-bar ${even ? 'dw-glass' : 'pane'}${upright ? ' upright' : ''}`} style={even ? { '--steps': ticks.length } : undefined} ref={box}>
      <div class="years-track" ref={bar} role="slider" tabIndex={0} aria-label="Year" aria-orientation={upright ? 'vertical' : 'horizontal'} aria-valuemin={start} aria-valuemax={NOW} aria-valuenow={shown} aria-valuetext={shown >= 2000 ? 'Today' : `Around ${shown}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setHand(null)} onKeyDown={key}>
        {ticks.map((t) => <span key={t} class={`tick${t === NOW ? ' is-word' : ''}${(even ? Math.abs(part(t) - part(shown)) * steps < .66 : Math.abs(t - shown) < clear) ? ' under' : ''}`} style={upright ? { top: `${at(t)}%` } : { left: `${at(t)}%` }}>{t === NOW ? 'Today' : t}</span>)}
        <span class={`bead${word === 'Today' ? ' is-word' : ''}`} style={upright ? { top: `${at(shown)}%` } : { left: `${at(shown)}%` }}>{word}</span>
      </div>
    </div>
  )
}
