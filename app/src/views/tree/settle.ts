// Finds a place for everybody in a few rows at once: nobody closer than they may be, and otherwise as near as possible to where they'd like to be.
export interface Rule { a: [number, number][]; least: number }
export interface Wish { a: [number, number][]; is: number; pull: number }

/** Rules are kept exactly, wishes as well as they can be. Each is a sum of places, like "the middle of two people". */
export function settleRows(x: number[], rules: Rule[], wishes: Wish[], rounds = 400): number[] {
  const at = (a: [number, number][]) => a.reduce((s, [i, k]) => s + x[i] * k, 0)
  const size = (a: [number, number][]) => a.reduce((s, [, k]) => s + k * k, 0) || 1
  const rs = rules.map((r) => ({ ...r, n: size(r.a) })), ws = wishes.map((w) => ({ ...w, n: size(w.a) }))
  for (let n = 0; n < rounds; n++) {
    const ease = n < rounds * 0.7 ? 1 : 0.3
    for (const w of ws) { const d = ((w.is - at(w.a)) / w.n) * w.pull * ease; for (const [i, k] of w.a) x[i] += d * k }
    for (let j = 0; j < 3; j++) for (const r of rs) { const d = r.least - at(r.a); if (d > 0) for (const [i, k] of r.a) x[i] += (d / r.n) * k }
  }
  for (let n = 0; n < 4000; n++) {
    let worst = 0
    for (const r of rs) { const d = r.least - at(r.a); if (d > 0) { worst = Math.max(worst, d); for (const [i, k] of r.a) x[i] += ((d + 0.01) / r.n) * k } }
    if (worst < 0.05) break
  }
  return x
}
