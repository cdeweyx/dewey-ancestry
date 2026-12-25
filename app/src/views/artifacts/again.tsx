import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'

/** Runs `again` when the connection is back, for as long as `on`. A phone can say it's back a moment before it is, so it tries once more after that. */
export function useBack(on: boolean, again: () => void) {
  const now = useRef({ on, again }), later = useRef(0); now.current = { on, again }
  useEffect(() => {
    if (!on) return
    const back = () => { now.current.again(); clearTimeout(later.current); later.current = window.setTimeout(() => { if (now.current.on) now.current.again() }, 3000) }
    addEventListener('online', back); return () => removeEventListener('online', back)
  }, [on])
  useEffect(() => () => clearTimeout(later.current), [])
}

/** A picture that didn't come. It's asked for again by a press, or by itself when the connection is back, and it stays lost until it's really here. */
export function useAgain(src: string, onHere?: () => void) {
  const [lost, setLost] = useState<string | null>(null), [busy, setBusy] = useState(false), want = useRef<string | null>(src), bad = lost === src
  useEffect(() => { want.current = src; setBusy(false); return () => { want.current = null } }, [src])
  const again = () => {
    if (busy) return
    setBusy(true); const e = new Image(); e.src = src
    e.decode().then(() => { if (want.current === src) { setBusy(false); setLost(null); onHere?.() } }, () => { if (want.current === src) setBusy(false) })
  }
  useBack(bad, again)
  return { bad, busy, again, lose: () => setLost(src) }
}

/** What an opened picture says when it didn't come. */
export function Lost({ busy, again }: { busy: boolean; again(): void }) {
  const box = useRef<HTMLSpanElement>(null)
  // Its button goes when the picture comes, so the focus goes to the title and not to nowhere.
  useLayoutEffect(() => { const e = box.current!, title = e.closest('.ar-open')?.querySelector('h2'); return () => { if (e.contains(document.activeElement)) title?.focus({ preventScroll: true }) } }, [])
  return <span class="ar-lost" ref={box} role="alert"><span>{busy ? 'Opening…' : 'The picture didn’t open.'}</span><button class="dw-glass" aria-disabled={busy || undefined} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); again() }}>Try Again</button></span>
}
