import type { ComponentChildren } from 'preact'
import type { Picture as Pic } from '../data/types.ts'
import { Picture } from './bits.tsx'
import { fitOf, partOf, type Cut, type Part } from './fit.ts'
import '../styles/system.css'
import '../styles/columns.css'

/** Two columns on a computer: what's in `left` holds still while the right side goes by. It sits inside `dw-columns-room`, which has the edges. The Summary and the
 *  Timeline both use it. A page that needs its own elements puts the class `dw-columns` on one, with the left side as its first child. */
export const Columns = ({ left, children }: { left: ComponentChildren; children: ComponentChildren }) => <div class="dw-columns"><div>{left}</div><div>{children}</div></div>

interface Props {
  pic: Pic
  /** Only this part of the scan. A picture whose license says to keep it whole stays whole. */
  part?: Part | null
  /** That part in a file of its own, so the whole scan isn't loaded for it */
  cut?: Cut | null
  /** The lines the words are about, down the part that's shown: where they start and how tall they are, 0 to 1 */
  mark?: [number, number] | null
  alt: string
  onOpen(): void
}
/** One part of a scan, `width` pixels wide, or `width` as a list of sizes for the width it's drawn at. It's its own small file when there is one. Without one it's the whole scan, with the rest of it outside the window. */
export function PartOf({ pic, part, cut, alt, width }: { pic: Pic; part: Part; cut?: Cut | null; alt: string; width(share: number): string }) {
  return cut ? <Picture pic={{ ...pic, sizes: cut.sizes, width: cut.w, height: cut.h }} part={cut.at} alt={alt} width={width(1)} /> : <Picture pic={pic} alt={alt} width={width(part[2])} class="dw-columns-part" />
}
/** A print in the right column, whole or one part of a scan. Pressing it opens the picture. */
export function Print({ pic, part: some, cut, mark, alt, onOpen }: Props) {
  const part = pic.whole ? null : some, [, , w, h] = part ?? [0, 0, 1, 1], { half, own, ratio, width } = fitOf(pic.width * w, pic.height * h, pic.max)
  return (
    <button class={`dw-print dw-columns-print${half ? ' is-half' : ''}`} data-pic={pic.id} style={{ '--dw-own': `${own}px`, '--dw-ratio': ratio }} onClick={onOpen}>
      <span class="dw-columns-shown" style={part && !cut ? partOf(part) : undefined}>
        {part ? <PartOf pic={pic} part={part} cut={cut} alt={alt} width={(share) => `${Math.round(width / share)}px`} /> : <Picture pic={pic} alt={alt} width={`${width}px`} />}
        {mark && <i class="dw-mark" aria-hidden="true" style={{ '--dw-from': `${mark[0] * 100}%`, '--dw-high': `${mark[1] * 100}%` }} />}
      </span>
    </button>
  )
}
