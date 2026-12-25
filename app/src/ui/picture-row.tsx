import type { Picture as Pic } from '../data/types.ts'
import { Picture, tidy } from './bits.tsx'
import '../styles/system.css'
import '../styles/picture-row.css'

/** The part of a picture that reads at this size: for a record, the person's own line. */
const cutOf = (x: Pic): Pic => (!x.whole && x.line?.square ? { ...x, sizes: x.line.square, width: 560, height: 560 } : x)

interface Props {
  title: string
  /** The quiet line under the title: a year, a place */
  under?: string
  pic?: Pic | null
  /** What stands where the picture goes when there isn't one, like a year. With neither, the row starts at the words. */
  stand?: string
  onPress(): void
}
/** One row of a list on a phone: a small print, a title and one quiet line. The whole row is the button. The Timeline and Places both use it, inside `dw`. */
export const PictureRow = ({ title, under, pic, stand, onPress }: Props) => (
  <button class={`dw-pic-row${pic || stand ? '' : ' is-bare'}`} onClick={onPress}>
    {pic ? <span class={`dw-print${pic.whole ? ' is-whole' : pic.kind === 'Photo' && pic.height > pic.width * 1.2 ? ' is-tall' : ''}`}><Picture pic={cutOf(pic)} alt="" width="96px" /></span> : stand ? <span class="dw-pic-stand" aria-hidden="true">{stand}</span> : null}
    <span class="dw-pic-say"><span class="dw-pic-title">{tidy(title)}</span>{under && <span class="dw-small">{tidy(under)}</span>}</span>
  </button>
)
