// The room a person takes on the screen, name and picture together. The checks, the buttons and the slide out from under a page all go by it.
import { look, nameSize, wide } from './look.ts'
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
/** The same, a line at a time, since a short first name over a long last one leaves room beside it. */
export function wordBoxes(n: Node): Box[] {
  const l = n.label!, all = nameBox(n); if (l.at === 'piece' || l.at === 'right') return [all]
  const high = l.size * look.lead, rows = l.lines.map((t, i) => { const w = wide(t, l.size, l.face) / 2; return { x0: n.x - w, x1: n.x + w + (i ? 0 : beside(n)), y0: all.y0 + high * i, y1: all.y0 + high * (i + 1) } })
  return l.h > high * l.lines.length + 1 ? [...rows, { ...all, y0: all.y0 + high * l.lines.length }] : rows
}
/** Name and picture, and never smaller than a fingertip. `least` is a little less on the way down to Conor, where people stand close. */
export function pressBox(n: Node, least = look.press): Box {
  const b = n.label ? nameBox(n) : { x0: n.x, x1: n.x, y0: n.y, y1: n.y }
  if (n.r) { b.x0 = Math.min(b.x0, n.x - n.r); b.x1 = Math.max(b.x1, n.x + n.r); b.y0 = Math.min(b.y0, n.y - n.r); b.y1 = Math.max(b.y1, n.y + n.r) }
  const tall = n.label?.at === 'right' ? Math.min(least, n.label.h) : least, dx = Math.max(0, least - (b.x1 - b.x0)) / 2, dy = Math.max(0, tall - (b.y1 - b.y0)) / 2
  return { x0: b.x0 - dx, x1: b.x1 + dx, y0: b.y0 - dy, y1: b.y1 + dy }
}
/** Where somebody's name and picture are on the screen, however close it's drawn. In the fan a name grows slower than the rest, and keeps to its picture. */
export function onScreen(n: Node, { x, y, z }: { x: number; y: number; z: number }): { name: Box | null; pic: Box | null } {
  const l = n.label, r = n.r * z, cx = n.x * z + x, cy = n.y * z + y, pic = n.kind === 'face' ? { x0: cx - r, x1: cx + r, y0: cy - r, y1: cy + r } : null
  if (!l?.lines.length) return { name: null, pic }
  if (l.at !== 'piece') { const b = nameBox(n); return { name: { x0: b.x0 * z + x, x1: b.x1 * z + x, y0: b.y0 * z + y, y1: b.y1 * z + y }, pic } }
  const k = nameSize(1, z), b = nameBox({ ...n, x: 0, y: 0, label: { ...l, dx: 0, dy: 0 } }), mx = cx + (l.dx ?? 0) * z, my = pic ? cy + r + (look.fanGap + l.h / 2) * k : cy + (l.dy ?? 0) * z
  return { name: { x0: mx + b.x0 * k, x1: mx + b.x1 * k, y0: my + b.y0 * k, y1: my + b.y1 * k }, pic }
}
