// The still of the Overview under the map, which the page shows before the app is here. public/first.js draws it, and this is how the
// app hands over from it to the live map.
interface Still { has(): boolean; shown: Promise<void>; show(): void; hide(): void; meet(proj: Proj | undefined, calm: boolean): Promise<number> }
type Proj = (x: number, y: number, z: number) => number[]
interface Someone { core?: boolean; ph?: number; r0?: number; sr?: number; pin?: number }

const page = () => (globalThis as { still?: Still }).still
interface Lag { toCome: number; came: number; jobs: number; busy: number; sharp: number; hd: number }
const map = () => (globalThis as { __flight?: { proj?: Proj; people?: Someone[]; cam?: { x: number; z: number; d: number }; lag?(): Lag } }).__flight

export const still = {
  has: () => !!page()?.has(),
  /** When it's there to see. The map's own files wait for it. */
  shown: () => page()?.shown ?? Promise.resolve(),
  show: () => page()?.show(),
  hide: () => page()?.hide(),
  /** Lines it up with the live map, to the pixel. */
  meet: (calm: boolean) => page()?.meet(map()?.proj, calm) ?? Promise.resolve(0),
}

/** How big the closest family's pictures are on the map, all together, or 0 until every one is there (1 when none of them has a picture). The still has them already, so the map waits for its own to arrive and stop growing. */
export const sizeNow = () => { const all = (map()?.people ?? []).filter((p) => p.core && p.ph); return !all.length ? 1 : all.every((p) => (p.r0 ?? 0) > 0 && (p.pin ?? 1) > .97) ? all.reduce((n, p) => n + (p.sr ?? p.r0 ?? 0), 0) : 0 }

/** Whether the land in view is as sharp as it gets: its nearest pieces and the finest sheet are in, and nothing is on its way to the graphics chip. A phone's map
 *  starts from one small soft file and fetches 41 more, and the first 9 are the ones in view here. The plain map has nothing to wait for. */
export const isSharp = () => { const l = map()?.lag?.(); return !l || (!l.jobs && !l.busy && l.sharp > 0 && l.hd === 3 && (l.toCome + l.came === 0 || l.came >= 9)) }
/** Where the map is looking from, to tell when somebody has moved it. */
export const lookingFrom = () => { const c = map()?.cam; return c ? [c.x, c.z, c.d] : [] }

/** Whether the map has drawn land yet: a blank sky is one color all over. Asked in the same frame it draws in. */
export const hasLand = (c: HTMLCanvasElement | null, atLeast: number) => {
  try {
    const t = document.createElement('canvas'); t.width = t.height = 12; const x = t.getContext('2d', { willReadFrequently: true })!; x.drawImage(c!, 0, 0, 12, 12)
    const d = x.getImageData(0, 0, 12, 12).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 250) return false; lo = Math.min(lo, d[i]); hi = Math.max(hi, d[i]) }
    return hi - lo > atLeast
  } catch { return false }
}
