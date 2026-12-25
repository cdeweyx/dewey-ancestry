import { useEffect, useRef } from 'preact/hooks'
import type { ShowStep } from '../data/types.ts'
import { Truth, tidy } from './bits.tsx'
import { Icon } from './icons.tsx'

/** The guided showing. The presenter moves it with a clicker, the arrow keys, Space or the buttons, and can leave any time. */
export function Show({ steps, at, onStep, onLeave, onBand }: { onBand(): void; steps: ShowStep[]; at: number; onStep(i: number): void; onLeave(): void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const on = ['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key), off = ['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)
      if ((e.key === ' ' || e.key === 'Enter') && (e.target as HTMLElement).closest?.('button')) return
      if (on || off) { e.preventDefault(); e.stopPropagation(); const n = at + (on ? 1 : -1); if (n >= 0 && n < steps.length) onStep(n) }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onLeave() }
    }
    addEventListener('keydown', k, true); return () => removeEventListener('keydown', k, true)
  }, [at, steps])
  useEffect(() => { let lock: any; const get = () => { if (!document.hidden) (navigator as any).wakeLock?.request('screen').then((l: any) => (lock = l), () => {}) }; get(); document.addEventListener('visibilitychange', get); return () => { document.removeEventListener('visibilitychange', get); lock?.release?.() } }, [])
  // In full screen the browser keeps Escape for itself, so leaving full screen leaves the showing too.
  useEffect(() => { const out = () => { if (!document.fullscreenElement) onLeave() }; document.addEventListener('fullscreenchange', out); return () => document.removeEventListener('fullscreenchange', out) }, [])
  // The band's height, so the flight, the ground and the pictures can all stay clear of it.
  const band = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const tell = () => { document.documentElement.style.setProperty('--band', `${innerHeight - band.current!.getBoundingClientRect().top}px`); onBand() }
    const o = new ResizeObserver(tell); o.observe(band.current!); addEventListener('resize', tell); tell()
    return () => { o.disconnect(); removeEventListener('resize', tell); document.documentElement.style.removeProperty('--band') }
  }, [])
  const s = steps[at]
  return (
    <div class="show" ref={box} role="region" aria-label="The showing">
      <div class="show-band" ref={band}>
      <div class="show-words" key={at} role="status"><div><h2>{tidy(s.title)}</h2>{s.label && <Truth label={s.label} />}</div>{s.text && <p>{tidy(s.text)}</p>}</div>
      <div class="show-keys">
        <button class="icon-btn" disabled={at === 0} onClick={() => onStep(at - 1)} aria-label="Back one"><Icon name="back" /></button>
        <span aria-label={`Step ${at + 1} of ${steps.length}`}>{at + 1} / {steps.length}</span>
        {at < steps.length - 1 ? <button class="btn main" onClick={() => onStep(at + 1)}>Next<Icon name="next" /></button> : <button class="btn main" onClick={onLeave}>Look around</button>}
        <button class="icon-btn" onClick={onLeave} aria-label="Leave the showing"><Icon name="close" /></button>
      </div>
      </div>
    </div>
  )
}
