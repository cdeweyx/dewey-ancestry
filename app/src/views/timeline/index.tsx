import { useEffect, useMemo, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { allLives, opensOn } from './lives.ts'
import { Choice } from './choice.tsx'
import { Lives } from './lives.tsx'
import { hadMoments, loadMoments, type Moment } from './moments.ts'
import { Rows, Stories } from './stories.tsx'
import './timeline.css'

/** What happened to this family, in order, and whose lives overlapped.
 *  #/timeline is the stories, #/timeline/1880 or a moment's id opens one, and #/timeline/lives/p60/family is one person's close family. */
export default function Timeline(v: ViewProps) {
  const { f, path, setPath, base, small, last, heading } = v
  const { lives, at } = useMemo(() => { const { lives } = allLives(f); return { lives, at: new Map(lives.map((l) => [l.p.id, l])) } }, [f])
  const [moments, setMoments] = useState<Moment[] | null>(() => (base ? hadMoments(f, base) : [])), [bad, setBad] = useState(false), [again, setAgain] = useState(0)
  useEffect(() => {
    if (moments || !base) return
    let gone = false
    setBad(false); loadMoments(f, base, at).then((m) => { if (!gone) setMoments(m) }, (e) => { console.warn('The moments did not load:', e); if (!gone) setBad(true) })
    return () => { gone = true }
  }, [f, base, again])

  // Lives needs the width of a computer. With no moments to show, it's all there is.
  const none = moments?.length === 0, inLives = !small && lives.length > 0 && (path[0] === 'lives' || none)
  const first = useMemo(() => (last && at.has(last) ? last : opensOn(lives)?.p.id ?? null), [lives, last])
  const id = path[0] === 'lives' && path[1] && at.has(path[1]) ? path[1] : first
  return (
    <div class={`tl dw dw-wall${inLives ? ' tl-full' : ''}${v.still ? ' tl-calm' : ''}`}>
      <h1 class="sr" ref={heading} tabIndex={-1}>Timeline</h1>
      {!small && !none && lives.length > 0 && <Choice label="What the timeline shows" all={['Stories', 'Lives']} now={inLives ? 1 : 0} away={!!v.person} onPick={(i) => setPath(i ? ['lives'] : [])} />}
      {inLives && id ? <Lives {...v} lives={lives} at={at} id={id} risen={path[0] === 'lives' && path[1] === id && path[2] === 'family'} />
        : bad ? <div class="tl-bad" role="alert"><p>The stories didn’t load.</p><button class="tl-link" onClick={() => setAgain(again + 1)}>Try Again</button></div>
          : moments && !none ? (small ? <Rows {...v} moments={moments} start={v.start} at={path[0] === 'lives' ? null : path[0] ?? null} /> : <Stories {...v} moments={moments} at={path[0] ?? null} />)
            : none && <p class="tl-bad">There are no stories here yet.</p>}
    </div>
  )
}
