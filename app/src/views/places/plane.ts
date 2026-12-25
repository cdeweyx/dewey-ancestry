// The flat map everything in this view is drawn on, in kilometers, with y going down. America and the north of Europe are two pieces of
// it, each drawn true to shape, with less ocean between them than there is. The tool that makes the pictures of the land uses this too.

export interface Piece { id: string; /** where it's drawn true, and its middle */ lat1: number; lat2: number; lat0: number; lon0: number; scale: number; dx: number; dy: number }
export const PIECES: Record<'america' | 'europe', Piece> = {
  america: { id: 'america', lat1: 31, lat2: 45, lat0: 38, lon0: -88, scale: 1, dx: 0, dy: 0 },
  europe: { id: 'europe', lat1: 52, lat2: 62, lat0: 57, lon0: 2, scale: 1.5, dx: 3800, dy: -60 },
}
const R = 6371, rad = Math.PI / 180
const set = (p: Piece) => {
  const n = (Math.sin(p.lat1 * rad) + Math.sin(p.lat2 * rad)) / 2, c = Math.cos(p.lat1 * rad) ** 2 + 2 * n * Math.sin(p.lat1 * rad)
  return { n, c, r0: Math.sqrt(c - 2 * n * Math.sin(p.lat0 * rad)) / n }
}
const known = new Map<Piece, ReturnType<typeof set>>()
const of = (p: Piece) => known.get(p) ?? (known.set(p, set(p)), known.get(p)!)
export const pieceAt = (lon: number): Piece => (lon < -35 ? PIECES.america : PIECES.europe)

/** Equal-area, so a county in Kentucky and a parish in Norway can be compared inside their own piece. */
export function toPlane(lat: number, lon: number, p = pieceAt(lon)): [number, number] {
  const { n, c, r0 } = of(p), r = Math.sqrt(c - 2 * n * Math.sin(lat * rad)) / n, t = n * (lon - p.lon0) * rad
  return [p.dx + p.scale * R * r * Math.sin(t), p.dy - p.scale * R * (r0 - r * Math.cos(t))]
}
export function toEarth(x: number, y: number, p: Piece): [number, number] {
  const { n, c, r0 } = of(p), X = (x - p.dx) / p.scale / R, Y = r0 - (p.dy - y) / p.scale / R
  return [Math.asin((c - (X * X + Y * Y) * n * n) / (2 * n)) / rad, p.lon0 + Math.atan2(X, Y) / n / rad]
}
