import type { Picture as Pic } from '../data/types.ts'
import { Picture, tidy } from './bits.tsx'
import { PartOf } from './columns.tsx'
import { partOf, staysWhole, windowOn, type Cut } from './fit.ts'
import '../styles/system.css'
import '../styles/columns.css'
import '../styles/picture-row.css'

const WIDE = 96, HIGH = 74

/** The part of a picture that reads at this size: for a record, the person's own line. */
const cutOf = (x: Pic): Pic => (!x.whole && x.line?.square ? { ...x, sizes: x.line.square, width: 560, height: 560 } : x)

interface Props {
  title: string
  /** The quiet line under the title: a year, a place */
  under?: string
  pic?: Pic | null
  /** Where to look on a scan at this size, when its middle says nothing: left, top and height, 0 to 1 */
  cut?: [number, number, number] | null
  /** That place in a file of its own */
  made?: Cut | null
  /** What stands where the picture goes when there isn't one, like a year. It's read out like the rest, so leave it out of `under`. With neither, the row starts at the words. */
  stand?: string
  onPress(): void
}
/** A title with its short hyphenated words in one piece, so "Ninety-eight" never breaks after its hyphen. */
export const whole = (t: string) => t.split(/(\s+)/).map((x) => (staysWhole(x) ? <span class="dw-whole">{x}</span> : x))
/** That part of the scan, and nothing around it. */
function Window({ pic, cut, made }: { pic: Pic; cut: [number, number, number]; made?: Cut | null }) {
  const part = windowOn(cut, pic.width / pic.height, WIDE / HIGH)
  return <span class="dw-columns-shown" style={{ ...partOf(part), '--dw-ratio': WIDE / HIGH }}><PartOf pic={pic} part={part} cut={made} alt="" width={(share) => `${Math.round(WIDE / share)}px`} /></span>
}
/** One row of a list on a phone: a small print, a title and one quiet line. The whole row is the button. The Timeline and Places both use it, inside `dw`. */
export const PictureRow = ({ title, under, pic, cut, made, stand, onPress }: Props) => (
  <button class={`dw-pic-row${pic || stand ? '' : ' is-bare'}`} onClick={onPress}>
    {pic ? <span class={`dw-print${pic.whole ? ' is-whole' : pic.kind === 'Photo' && pic.height > pic.width * 1.2 ? ' is-tall' : ''}`}>{cut && !pic.whole ? <Window pic={pic} cut={cut} made={made} /> : <Picture pic={cutOf(pic)} alt="" width={`${WIDE}px`} />}</span> : stand ? <span class="dw-pic-stand">{stand}</span> : null}
    <span class="dw-pic-say"><span class="dw-pic-title">{whole(tidy(title))}</span>{under && <span class="dw-small">{tidy(under)}</span>}</span>
  </button>
)
