import { useEffect, useState } from 'preact/hooks'
import type { ViewProps } from '../view.ts'
import { Film } from './film.tsx'
import Steps from './steps-view.tsx'
import { loadStory, storyHere } from './story.ts'

/** The Story. A film when the data has one, and otherwise the steps that came before it. */
export default function Summary(props: ViewProps) {
  const { base } = props, [story, setStory] = useState(() => storyHere(base))
  useEffect(() => { if (!base || story) return; let gone = false; loadStory(base).then((s) => { if (!gone) setStory(s) }, () => {}); return () => { gone = true } }, [base])
  return story?.format === 3 ? <Film {...props} film={story} /> : <Steps {...props} />
}
