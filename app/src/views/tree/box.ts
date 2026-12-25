// The room a person takes on the screen, name and picture together. The checks, the buttons and the slide out from under a page all go by it.
import { look, wide } from './look.ts'
import type { Node } from './scene.ts'

export interface Box { x0: number; y0: number; x1: number; y1: number }
const beside = (n: Node) => (n.label?.then && n.label.at !== 'right' ? 12 + wide(n.label.then, look.relation, 'plain') : 0)
/** Where a name sits, with everything that goes with it. */
export function nameBox(n: Node): Box {
  const l = n.label!
  if (l.at === 'piece') { const x = n.x + (l.dx ?? 0), y = n.y + (l.dy ?? 0), c = Math.abs(Math.cos(l.turn ?? 0)), s = Math.abs(Math.sin(l.turn ?? 0)), w = (l.w * c + l.h * s) / 2, h = (l.w * s + l.h * c) / 2; return { x0: x - w, x1: x + w, y0: y - h, y1: y + h } }
  if (l.at === 'right') return { x0: n.x + n.r + look.besideDot, x1: n.x + n.r + look.besideDot + l.w, y0: n.y - l.size / 2, y1: n.y + l.size / 2 }
  const y0 = l.at === 'under' ? n.y + n.r + look.underFace : n.y - (l.size * look.lead) / 2
  return { x0: n.x - l.w / 2, x1: n.x + l.w / 2 + beside(n), y0, y1: y0 + l.h }
}
/** Name and picture, and never smaller than a fingertip. `least` is a little less on the way down to Conor, where people stand close. */
export function pressBox(n: Node, least = look.press): Box {
  const b = n.label ? nameBox(n) : { x0: n.x, x1: n.x, y0: n.y, y1: n.y }
  if (n.r) { b.x0 = Math.min(b.x0, n.x - n.r); b.x1 = Math.max(b.x1, n.x + n.r); b.y0 = Math.min(b.y0, n.y - n.r); b.y1 = Math.max(b.y1, n.y + n.r) }
  const tall = n.label?.at === 'right' ? Math.min(least, n.label.h) : least, dx = Math.max(0, least - (b.x1 - b.x0)) / 2, dy = Math.max(0, tall - (b.y1 - b.y0)) / 2
  return { x0: b.x0 - dx, x1: b.x1 + dx, y0: b.y0 - dy, y1: b.y1 + dy }
}
