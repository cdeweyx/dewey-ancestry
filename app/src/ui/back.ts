import { useEffect, useRef } from 'preact/hooks'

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
