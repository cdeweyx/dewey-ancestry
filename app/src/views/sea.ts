/** How much of a piece of the map is sea, 0 to 1. Water is bluer than it's red, and land never is. */
export function seaIn(px: ArrayLike<number>): number { let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 2] > px[i] * 1.15) n++; return px.length ? (n * 4) / px.length : 0 }
/** Whether the map is drawn at this pixel. One that's asleep or hasn't drawn this frame reads as see-through, or as solid black when its canvas has no see-through (the real one's doesn't). Neither is ever a color on the map. */
export const isDrawn = (px: ArrayLike<number>) => px[3] === 255 && px[0] + px[1] + px[2] > 0
/** The spot nearest to 60% sea. With no sea in any, the first. */
export const nearestSea = (seas: number[]) => seas.reduce((best, s, i) => (s && (!seas[best] || Math.abs(s - .6) < Math.abs(seas[best] - .6)) ? i : best), 0)
