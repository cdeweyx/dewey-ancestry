import { useLayoutEffect, useRef } from 'preact/hooks'

/** The centuries, down the right edge, the way the page runs. The one you're in sits on the lens, which slides from one to the next. */
export function Years({ years, now, away, onJump }: { years: number[]; now: number | null; away: boolean; onJump(year: number): void }) {
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = bar.current, on = el?.querySelector<HTMLElement>("[aria-current='true']"); if (!el) return
    el.toggleAttribute('data-none', !on); if (on) el.style.setProperty('--y', `${on.offsetTop}px`)
  }, [now, years.length])
  if (years.length < 2) return null
  return (
    <nav class={`tl-years dw-years dw-glass${away ? ' tl-away' : ''}`} aria-label="Years" inert={away || undefined} ref={bar}>
      <span class="tl-lens dw-years-lens" aria-hidden="true" />
      {years.map((y) => <button key={y} class="dw-years-one" aria-current={y === now ? 'true' : undefined} aria-label={`The ${y}s`} onClick={() => onJump(y)}>{y}</button>)}
    </nav>
  )
}
