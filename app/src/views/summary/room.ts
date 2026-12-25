import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Cut } from './story.ts'

/** The room for a picture on a computer: how wide its column is and how tall it may be, in pixels, without its white edge. The styles have the same numbers. */
export interface Room { wide: number; tall: number; /** the window */ w: number; h: number; /** one rem, since larger text needs more room */ rem: number; /** where the column starts and ends across it */ left: number; end: number }
const YEARS = 85, EDGE = 10, BESIDE = 420, LEAST = 250, BETWEEN = 40
export function roomIn(w: number, h: number, rem = 17, /** how wide the years are, which grows with the text */ years = YEARS): Room {
  const left = Math.max(w * .0778, w / 2 - 608) + Math.min(380, w * .264), side = Math.max(Math.min(148, Math.max(108, w * .1157)), years + 46)
  const all = Math.min(800, w - left - side)
  return { w, h, rem, left, end: left + all, wide: all - EDGE, tall: Math.min(w >= 1400 ? 440 : 400, h * .62) }
}
/** How wide a picture is drawn: the whole column, or as much of it as its own pixels and the height allow. */
export const widthIn = (c: Cut, room: { wide: number; tall: number }) => Math.round(Math.min(room.wide, c.max, room.tall * c.w / c.h))
/** One too narrow to hold a page by itself has its words beside it, as long as there's room for them to read well. */
export const isBeside = (c: Cut, room: Room) => { const w = widthIn(c, room) + EDGE; return w < BESIDE && room.wide + EDGE - w - BETWEEN >= LEAST }

/** How far left the column goes to be 24 clear of whatever takes `taken` at the right, and how wide it is then when there isn't room for all of it. */
export function slideFor({ w, left, end }: Room, taken: number): { by: number; wide: number | null } {
  const clear = w - taken - 24, over = taken ? Math.max(0, end - clear) : 0
  return left - over >= 16 ? { by: over, wide: null } : { by: left - 16, wide: Math.round(clear - 16) }
}

/** Full Screen is for a whole room. A picture that can fill most of it goes over its words, up to 1040 by 560 on a 1440 by 900 screen, and a smaller one stands beside them. */
export function onTop(c: Cut, room: Room) { return widthIn(c, { wide: room.w * .7222, tall: room.h * .6222 }) >= room.w * .625 }

const now = () => ({ w: document.documentElement.clientWidth, h: innerHeight, rem: parseFloat(getComputedStyle(document.documentElement).fontSize) })
export function useRoom(years?: number): Room {
  const [win, set] = useState(now)
  useEffect(() => {
    let t = 0
    const f = () => { cancelAnimationFrame(t); t = requestAnimationFrame(() => set((was) => { const n = now(); return n.w === was.w && n.h === was.h && n.rem === was.rem ? was : n })) }
    f(); addEventListener('resize', f); return () => { cancelAnimationFrame(t); removeEventListener('resize', f) }
  }, [years]) // text that changes size while the page is open says nothing, but the years get wider
  return useMemo(() => roomIn(win.w, win.h, win.rem, years), [win, years])
}
