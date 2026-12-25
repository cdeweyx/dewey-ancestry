import large from '../art/the-deweys.svg?raw'
import small from '../art/the-deweys-small.svg?raw'

const inner = (svg: string) => ({ box: /viewBox="([^"]+)"/.exec(svg)![1], path: / d="([^"]+)"/.exec(svg)![1] })
const DRAWN = { large: inner(large), small: inner(small) }

/** The site's name. "The Deweys" is drawn, in one color taken from the text around it. Any other name, like the made-up family's, is set in the heading type.
 *  Use `small` under 200px wide: its thin strokes are heavier. */
export function Wordmark({ title, small: tiny = false }: { title: string; small?: boolean }) {
  if (title !== 'The Deweys') return <span class="d-title">{title}</span>
  const { box, path } = tiny ? DRAWN.small : DRAWN.large
  return <svg class="d-wordmark" viewBox={box} role="img" aria-label={title} stroke={tiny ? 'currentColor' : undefined} stroke-width={tiny ? 34 : undefined}><path d={path} /></svg>
}
