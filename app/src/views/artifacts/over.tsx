import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Family } from '../../data/family.ts'
import type { Picture } from '../../data/types.ts'
import type { Made } from './made.ts'
import { Open, type Home } from './open.tsx'
import { piecesFor, type Piece } from './pieces.ts'
import type { Box } from './stage.tsx'
import './artifacts.css'

export { fetchMade, NONE } from './made.ts'

/** The pictures a page has out, but not the ones on their way off it. */
const onPage = (x: Piece) => x.says.flatMap((y) => [...document.querySelectorAll<HTMLElement>(`[data-pic="${CSS.escape(y.id)}"]`)]).filter((e) => !e.closest('.sheet-was, .leaving, .is-leaving'))
type Edges = [left: number, top: number, right: number, bottom: number]
const inside = ([l, t, r, b]: Edges, on: DOMRect): Edges => [Math.max(l, on.left), Math.max(t, on.top), Math.min(r, on.right), Math.min(b, on.bottom)]

/** Where a page shows this picture. Null when it shows something else, like a face or a line cut out of it, or when too little of it can be seen. */
function placeOf(e: HTMLElement, x: Piece): Box | null {
  const img = e.querySelector('img'), [cx, cy, cw, ch] = img?.dataset.part?.split(' ').map(Number) ?? [0, 0, 1, 1] // a strip in its own file: the whole picture is around it
  if (!img?.naturalWidth || Math.abs((img.naturalWidth / cw) / (img.naturalHeight / ch) / x.shape - 1) > 0.03) return null
  const r = img.getBoundingClientRect(), s = getComputedStyle(img), [px, py] = s.objectPosition.split(' ').map((n) => (n.endsWith('%') ? parseFloat(n) / 100 : 0.5))
  // All of it, even when it's drawn larger than its frame.
  const w = s.objectFit === 'cover' ? Math.max(r.width, r.height * x.shape) : s.objectFit === 'contain' ? Math.min(r.width, r.height * x.shape) : r.width, h = w / x.shape
  const all = img.dataset.part ? { x: r.left - (cx * r.width) / cw, y: r.top - (cy * r.width) / cw / x.shape, w: r.width / cw, h: r.width / cw / x.shape } : { x: r.left + (r.width - w) * px, y: r.top + (r.height - h) * (py ?? 0.5), w, h }
  let shows: Edges = [Math.max(all.x, r.left), Math.max(all.y, r.top), Math.min(all.x + all.w, r.right), Math.min(all.y + all.h, r.bottom)]
  for (let up = img.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflow !== 'visible') shows = inside(shows, up.getBoundingClientRect())
  shows = inside(shows, new DOMRect(0, 0, innerWidth, innerHeight))
  const wide = shows[2] - shows[0], high = shows[3] - shows[1], own = e.getBoundingClientRect()
  return wide > 0 && high > 0 && wide * high > own.width * own.height * 0.4 ? { ...all, cut: { x: shows[0], y: shows[1], w: wide, h: high } } : null
}

interface Props {
  f: Family; list: Picture[]; start: number; /** The one that was pressed, and its button. Forward can open it at another one */ from: number; button: HTMLElement | null; made: Made; base: string | null; small: boolean; still: boolean
  /** Closed, and on its way back to the page */
  leaving: boolean
  /** The arrows went on to this one of the list */
  onTurn(i: number): void
  onClose(): void; onGone(): void; openPerson(id: string): void
  /** Over the plain list, which is higher up than a view */
  high: boolean
}
/** One picture over any other view, or over somebody's page, the way Artifacts opens it. The arrows go through the pictures of the place it was opened from. */
export default function Over({ f, list, start, from, button, onTurn, made, base, small, still, leaving, onClose, onGone, openPerson, high }: Props) {
  const all = useMemo(() => piecesFor(f, list, Math.min(2, Math.max(1, devicePixelRatio)), list[from]?.id), [f, list, from]), pieceOf = (n: number) => all.find((x) => x.says.some((y) => y.id === list[n]?.id))
  const [id, setId] = useState(() => pieceOf(start)?.id), x = all.find((y) => y.id === id)
  const [pressed] = useState(button), began = useRef(pieceOf(from))
  // The one that was pressed comes first, since a round face and a print can both be the same picture.
  const out = (y: Piece) => { const e = onPage(y); return y === began.current && pressed?.isConnected ? [pressed, ...e] : e }
  const place = (y: Piece) => out(y).map((e) => placeOf(e, y)).find(Boolean) ?? null
  const home: Home = {
    place, button: () => (pressed?.isConnected ? pressed : (began.current && onPage(began.current)[0]) ?? null),
    // On a phone it grows out of a window that's as tall as the picture, so it has to show whole.
    glass: (y) => { const b = place(y), c = b?.cut; return b && c && c.w > b.w - 3 && c.h > b.h - 3 ? new DOMRect(b.x, b.y, b.w, b.h) : null },
  }
  // A sheet it was opened from has dimmed the page already, and once is enough.
  const [dimmed] = useState(() => [...document.querySelectorAll('.dw-dim')].some((e) => !e.closest('.v-artifacts, .leaving, .is-leaving')))
  // Nothing in it may be opened, so there's nothing to show.
  useLayoutEffect(() => { if (!x) { if (leaving) onGone(); else onClose() } }, [x, leaving])
  // The one on the page is gone while this one is open, so there are never two of it.
  useLayoutEffect(() => { const e = x && out(x).filter((e) => placeOf(e, x)).flatMap((e) => e.querySelector('img') ?? []); e?.forEach((i) => { i.style.visibility = 'hidden' }); return () => e?.forEach((i) => { i.style.visibility = '' }) }, [x])
  return x ? <div class={`v-artifacts ar-room dw${high ? ' is-high' : ''}${dimmed ? ' is-dimmed' : ''}`}><Open home={home} f={f} list={all} x={x} made={made} base={base} small={small} still={still} under={false} leaving={leaving} onGo={(to) => { setId(to); const y = all.find((z) => z.id === to); onTurn(list.findIndex((z) => y?.says.some((w) => w.id === z.id))) }} onClose={onClose} onGone={onGone} openPerson={openPerson} /></div> : null
}
