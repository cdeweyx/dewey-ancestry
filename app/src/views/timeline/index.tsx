import { useEffect, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { readMoments, hadMoments, loadMoments, type Moment } from './moments.ts'
import { Rows, Stories } from './stories.tsx'
import './timeline.css'
import { tryAgain } from '../../news.ts'

/** What happened to this family, in order. #/timeline is all of it, and #/timeline/1880 or a moment's id opens one. */
export default function Timeline(v: ViewProps) {
  const { f, path, setPath, base, small, heading } = v
  const [moments, setMoments] = useState<Moment[] | null>(() => {
    if (!f.local) return base ? hadMoments(f, base) : []
    const moments = f.shown.flatMap(p => (['born', 'died'] as const).flatMap(kind => {
      const when = p[kind]
      if (!when) return []
      const place = p.places.find(s => s.kind === kind)?.name
      return [{ id: p.id + '-' + kind, year: when.year, title: kind === 'born' ? 'Birth' : 'Death', text: (kind === 'born' ? 'Born' : 'Died') + (place ? ' in ' + place : '') + '.', people: [p.id] }]
    }))
    return readMoments(f, { moments })
  }), [bad, setBad] = useState(false), [again, setAgain] = useState(0)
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
      {bad ? <div class="tl-bad" role="alert"><p>The Timeline didn’t load.</p><button class="tl-link" onClick={() => tryAgain(() => setAgain(again + 1))}>Try Again</button></div>
        : moments && (!moments.length ? <p class="tl-bad">There’s nothing here yet.</p> : small ? <Rows {...v} moments={moments} at={at} /> : <Stories {...v} moments={moments} at={at} />)}
    </div>
  )
}
