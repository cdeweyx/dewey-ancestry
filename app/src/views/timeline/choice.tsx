import { useLayoutEffect, useRef } from 'preact/hooks'

/** Puts the pale lens under the chosen word, and keeps it there when the words change size. It slides only after it has been somewhere. */
function useLens(now: unknown, upright = false) {
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = bar.current; if (!el) return
    const put = () => {
      const on = el.querySelector<HTMLElement>("[aria-pressed='true'],[aria-current='true']")
      el.toggleAttribute('data-none', !on)
      if (on) { el.style.setProperty(upright ? '--y' : '--x', `${upright ? on.offsetTop : on.offsetLeft}px`); el.style.setProperty(upright ? '--h' : '--w', `${upright ? on.offsetHeight : on.offsetWidth}px`) }
    }
    put(); const o = new ResizeObserver(put); o.observe(el); return () => o.disconnect()
  }, [now])
  return bar
}

/** A view's own choices, in the top middle. */
export function Choice({ label, all, now, away, onPick }: { label: string; all: string[]; now: number; away: boolean; onPick(i: number): void }) {
  const bar = useLens(now)
  return (
    <div class={`tl-two dw-bar is-choice dw-glass${away ? ' tl-away' : ''}`} role="group" aria-label={label} inert={away || undefined} ref={bar as preact.RefObject<HTMLDivElement>}>
      <span class="dw-lens" aria-hidden="true" />
      {all.map((x, i) => <button key={x} aria-pressed={i === now} onClick={() => i !== now && onPick(i)}>{x}</button>)}
    </div>
  )
}

export interface Jump { year: number; say: string }
/** The years, down the right edge, the way the page runs. The century you're in sits under the lens. */
export function Years({ jumps, now, away, onJump }: { jumps: Jump[]; now: number | null; away: boolean; onJump(year: number): void }) {
  const bar = useLens(`${now} ${jumps.length}`, true)
  if (jumps.length < 2) return null
  return (
    <nav class={`tl-years dw-glass${away ? ' tl-away' : ''}`} aria-label="Years" inert={away || undefined} ref={bar}>
      <span class="tl-lens" aria-hidden="true" />
      {jumps.map((j) => <button key={j.year} class={/\d/.test(j.say) ? undefined : 'tl-now'} aria-current={j.year === now ? 'true' : undefined} aria-label={j.say === 'Today' ? 'Today' : `The ${j.say}s`} onClick={() => onJump(j.year)}>{j.say}</button>)}
    </nav>
  )
}
