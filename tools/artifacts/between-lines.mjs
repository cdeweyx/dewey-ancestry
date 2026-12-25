// Finds the white between the lines of a page, so a window onto it can end there and not halfway through a line.
import sharp from 'sharp'

/** The rows with next to no ink, as [first, last], top to bottom. `ink` is how much of each row is ink, 0 to 1. A row counts as white against
 *  the page's own full lines, so faint writing and heavy print both work. Fewer than 3 rows together is only a gap inside a letter. */
export function whiteRows(ink) {
  const full = [...ink].sort((a, b) => a - b)[Math.floor(ink.length * 0.8)] ?? 0, most = Math.max(0.004, full * 0.22), out = []
  for (let y = 0, from = -1; y <= ink.length; y++) {
    if (y < ink.length && ink[y] <= most) { if (from < 0) from = y } else if (from >= 0) { if (y - from >= 3) out.push([from, y - 1]); from = -1 }
  }
  return out
}
/** How much of each row is ink: darker than the paper around it, so a shadow or a stain isn't. */
export async function inkIn(png) {
  const { data, info: { width: w, height: h, channels: c } } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true }), around = await sharp(png).greyscale().blur(14).raw().toBuffer(), side = Math.round(w * 0.024)
  return Array.from({ length: h }, (_, y) => { let n = 0; for (let x = side; x < w - side; x++) if (around[(y * w + x) * c] - data[(y * w + x) * c] > 18) n++; return n / (w - 2 * side) })
}
