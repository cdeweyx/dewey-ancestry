import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { lastWord } from '../data/words.ts'
import { tidy } from './bits.tsx'

/** Between a bubble and its mark, and between a bubble and the edges of the window. */
const NEAR = 6, EDGE = 12
/** What a press outside still goes to. Anywhere else it only closes the bubble, so the page under it stays as it is. */
const PRESSED = 'a[href], button, input, [role="button"], [tabindex="0"]:not(canvas)'

/**
 * The one mark for something we aren't sure of: a small "?" that opens a bubble with the reason. Nothing else on the site says how sure we are.
 * A press outside, Escape or a second press closes it. `corner` is for a picture, where it sits on the lower right corner.
 */
export function Unsure({ why, corner }: { why: string | undefined; corner?: boolean }) {
  const [on, set] = useState(false), mark = useRef<HTMLButtonElement>(null), box = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const b = box.current, m = mark.current; if (!on || !b || !m) return
    b.showPopover?.() // over everything, so no sheet or panel cuts it off
    const put = () => {
      const r = m.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, under = r.bottom + NEAR
      if (r.bottom < 0 || r.top > innerHeight) return set(false)
      b.style.left = `${Math.max(EDGE, Math.min(innerWidth - w - EDGE, r.left + r.width / 2 - w / 2))}px`
      b.style.top = `${under + h > innerHeight - EDGE && r.top - NEAR - h > EDGE ? r.top - NEAR - h : under}px`
    }
    put(); addEventListener('scroll', put, true); addEventListener('resize', put)
    return () => { removeEventListener('scroll', put, true); removeEventListener('resize', put) }
  }, [on])
  useEffect(() => {
    if (!on) return
    const own = (e: Event) => e.target instanceof Node && (!!mark.current?.contains(e.target) || !!box.current?.contains(e.target))
    // Before anything else hears it, so Escape closes this and not the page it's on.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); set(false) } }
    const press = (e: MouseEvent) => { if (own(e)) return; if (!(e.target as Element).closest?.(PRESSED)) { e.preventDefault(); e.stopImmediatePropagation() } set(false) }
    addEventListener('keydown', key, true); addEventListener('click', press, true)
    return () => { removeEventListener('keydown', key, true); removeEventListener('click', press, true) }
  }, [on])
  if (!why) return null
  return (
    <span class={`dw-unsure${corner ? ' is-corner' : ''}`}>
      <button ref={mark} type="button" aria-label="Why we aren’t sure" aria-expanded={on} onClick={(e) => { e.stopPropagation(); set(!on) }}><i aria-hidden="true">?</i></button>
      <span class="sr" role="status">{on && tidy(why)}</span>
      {on && <span ref={box} class="dw-why" popover="manual" aria-hidden="true">{tidy(why)}</span>}
    </span>
  )
}

/** Some words, and the mark right after the last of them, which it never leaves for a line of its own. */
export function Words({ text, unsure }: { text: string; unsure?: string }) {
  if (!unsure) return <>{text}</>
  const [rest, last] = lastWord(text)
  return <>{rest}<span class="dw-kept">{last}<Unsure why={unsure} /></span></>
}
