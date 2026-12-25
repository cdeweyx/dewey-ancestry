import { useEffect, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { hadMoments, loadMoments, type Moment } from './moments.ts'
import { Rows, Stories } from './stories.tsx'
import './timeline.css'
import { tryAgain } from '../../news.ts'

/** What happened to this family, in order. #/timeline is all of it, and #/timeline/1880 or a moment's id opens one. */
export default function Timeline(v: ViewProps) {
  const { f, path, setPath, base, small, heading } = v
  const [moments, setMoments] = useState<Moment[] | null>(() => (base ? hadMoments(f, base) : [])), [bad, setBad] = useState(false), [again, setAgain] = useState(0)
  useEffect(() => {
    if (moments || !base) return
    let gone = false
    setBad(false); loadMoments(f, base).then((m) => { if (!gone) setMoments(m) }, (e) => { console.warn('The moments did not load:', e); if (!gone) setBad(true) })
    return () => { gone = true }
  }, [f, base, again])
  // The timeline once had a second half, at #/timeline/lives. A link to it opens the timeline.
  const old = path[0] === 'lives', at = old ? null : path[0] ?? null
  useEffect(() => { if (old) setPath([], 'replace') }, [old])
  return (
    <div class={`tl dw dw-wall${v.still ? ' tl-calm' : ''}`}>
      <h1 class="sr" ref={heading} tabIndex={-1}>Timeline</h1>
      {bad ? <div class="tl-bad" role="alert"><p>The stories didn’t load.</p><button class="tl-link" onClick={() => tryAgain(() => setAgain(again + 1))}>Try Again</button></div>
        : moments && (!moments.length ? <p class="tl-bad">There are no stories here yet.</p> : small ? <Rows {...v} moments={moments} at={at} /> : <Stories {...v} moments={moments} at={at} />)}
    </div>
  )
}
