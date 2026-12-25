import type { CSSProperties } from 'preact'
import { useState } from 'preact/hooks'
import { altFor, Picture, tidy } from '../../ui/bits.tsx'
import type { Picture as Pic } from '../../data/types.ts'
import type { Land } from './files.ts'
import type { Look } from './say.ts'

const set = (l: Land) => l.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')
/** A place's picture, or its land. If neither can load, its name carries it. `plain` is for one inside a button that already says the name. */
export function Shown({ look, name, width, plain, list }: { look: Look; name: string; width: string; plain?: boolean; /** cut for the top of the list */ list?: boolean }) {
  const [bad, setBad] = useState(false), { pic, shot, land } = look, at = (list && shot?.list) || shot?.at || [50, 50]
  if (pic) return <span class={`pl-shot${pic.whole ? ' is-whole' : ''}`} style={pic.whole ? undefined : { '--trim': shot?.trim ?? 0, '--at': `${at[0]}% ${at[1]}%` } as CSSProperties}><Picture pic={pic} class="pl-pic" width={width} alt={plain ? '' : altFor(pic)} /></span>
  if (!land || bad) return <span class="pl-shot pl-none" />
  return <span class="pl-shot"><img loading="lazy" class="pl-pic" alt={plain ? '' : `The land around ${name.replace(/^The /, 'the ')}`} sizes={width} srcset={set(land)} src={land.sizes[0].src} width={1200} height={750} decoding="async" draggable={false} onError={() => setBad(true)} /></span>
}
/** A place's circle on the map: its picture, cut close, or its land. `d` is how wide it is. */
export function Circle({ look, round, d }: { look: Look; round: Land | undefined; d: number }) {
  const [bad, setBad] = useState(0), { pic, shot } = look, off = { alt: '', decoding: 'async' as const, draggable: false }
  let img = null
  if (pic && !pic.whole && !bad) {
    const [cx, cy, z] = shot?.round ?? [0.5, 0.5, 1], s = Math.min(pic.width, pic.height) * z, l = Math.max(0, Math.min(pic.width - s, cx * pic.width - s / 2)), t = Math.max(0, Math.min(pic.height - s, cy * pic.height - s / 2)), part = (n: number) => `${((100 * n) / s).toFixed(2)}%`
    img = <img {...off} sizes={`${Math.ceil((d * pic.width) / s)}px`} srcset={pic.sizes.map((x) => `${x.src} ${x.w}w`).join(', ')} src={pic.sizes[Math.min(1, pic.sizes.length - 1)].src} style={{ width: part(pic.width), height: part(pic.height), left: `-${part(l)}`, top: `-${part(t)}` }} onError={() => setBad(1)} />
  } else if (round && bad < 2) img = <img {...off} sizes={`${Math.ceil(d)}px`} srcset={set(round)} src={round.sizes[0].src} style={{ width: '100%', height: '100%' }} onError={() => setBad(2)} />
  return <span class="dw-round pl-round" style={{ '--d': `${d.toFixed(1)}px` } as CSSProperties}><span>{img}</span></span>
}
/** A small picture of the land, for the shared row. */
export const landPic = (l: Land): Pic => ({ id: l.sizes[0].src, kind: 'Drawing', people: [], title: '', caption: '', why: '', sure: '', source: '', url: null, year: null, about: false, width: 1600, height: Math.round((1600 * l.h) / l.w), sizes: l.sizes, zoom: null, reads: '', face: null, label: null, missing: '' })
/** The space before a label. It's a real space, so a label that starts a new line starts at the edge. */
export const Gap = () => <span class="pl-gap"> </span>
/** The few words under a picture, and after a gap how sure we are of it. A label never follows a comma. */
export const Under = ({ says: [words, label] }: { says: string[] }) => <>{tidy(words)}{label && <><Gap /><span class="pl-label">{tidy(label)}</span></>}</>
