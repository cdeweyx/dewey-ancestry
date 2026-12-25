import { useState } from 'preact/hooks'
import { altFor, Picture } from '../../ui/bits.tsx'
import type { Picture as Pic } from '../../data/types.ts'
import type { Land } from './files.ts'
import type { Look } from './say.ts'

/** A place's picture, or the shape of its land. If neither can load, its name carries it. `plain` is for one inside a button that already says the name. */
export function Shown({ look, name, width, plain }: { look: Look; name: string; width: string; plain?: boolean }) {
  const [bad, setBad] = useState(false), { pic, land } = look
  if (pic) return <Picture pic={pic} class={pic.whole ? 'pl-pic is-whole' : 'pl-pic'} width={width} alt={plain ? '' : altFor(pic)} />
  if (!land || bad) return <span class="pl-pic pl-none" />
  return <img class="pl-pic pl-land" alt={plain ? '' : `The land around ${name.replace(/^The /, 'the ')}`} src={land.sizes[0].src} srcset={land.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')} sizes={width} width={1600} height={1000} loading="lazy" decoding="async" draggable={false} onError={() => setBad(true)} />
}
/** The shape of the land, as a picture the shared row can show. */
export const landPic = (l: Land): Pic => ({ id: l.sizes[0].src, kind: 'Drawing', people: [], title: '', caption: '', why: '', sure: '', source: '', url: null, year: null, about: false, width: 1600, height: 1000, sizes: l.sizes, zoom: null, reads: '', face: null, label: null, missing: '' })
