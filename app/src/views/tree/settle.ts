// Finds a place for everybody in a few rows at once: nobody closer than they may be, and otherwise as near as possible to where they'd like to be.
export interface Rule { a: [number, number][]; least: number }
export interface Wish { a: [number, number][]; is: number; pull: number }

/** Sums laid end to end, since this runs a few hundred thousand times for one drawing. */
function flat(all: { a: [number, number][] }[]) {
  const from = new Int32Array(all.length + 1), size = new Float64Array(all.length); let n = 0
  all.forEach((r, j) => { from[j] = n; n += r.a.length; size[j] = r.a.reduce((s, [, k]) => s + k * k, 0) || 1 }); from[all.length] = n
  const who = new Int32Array(n), by = new Float64Array(n); n = 0
  for (const r of all) for (const [i, k] of r.a) { who[n] = i; by[n++] = k }
  return { from, size, who, by, count: all.length }
}
/** Rules are kept exactly, wishes as well as they can be. Each is a sum of places, like "the middle of two people". */
export function settleRows(out: number[], rules: Rule[], wishes: Wish[], rounds = 400): number[] {
  const x = Float64Array.from(out), R = flat(rules), W = flat(wishes), least = Float64Array.from(rules, (r) => r.least), is = Float64Array.from(wishes, (w) => w.is), pull = Float64Array.from(wishes, (w) => w.pull)
  /** Pushes everybody apart who's too close, once. Returns the worst of it. */
  const push = (more: number) => {
    let worst = 0
    for (let j = 0; j < R.count; j++) {
      let s = 0; for (let n = R.from[j]; n < R.from[j + 1]; n++) s += x[R.who[n]] * R.by[n]
      const d = least[j] - s; if (d <= 0) continue
      if (d > worst) worst = d
      const e = (d + more) / R.size[j]; for (let n = R.from[j]; n < R.from[j + 1]; n++) x[R.who[n]] += e * R.by[n]
    }
    return worst
  }
  let before = x.slice()
  for (let t = 0; t < rounds; t++) {
    const ease = t < rounds * 0.7 ? 1 : 0.3
    for (let j = 0; j < W.count; j++) {
      let s = 0; for (let n = W.from[j]; n < W.from[j + 1]; n++) s += x[W.who[n]] * W.by[n]
      const e = ((is[j] - s) / W.size[j]) * pull[j] * ease; for (let n = W.from[j]; n < W.from[j + 1]; n++) x[W.who[n]] += e * W.by[n]
    }
    push(0); push(0); push(0)
    // Everybody's where they'll stay: on to the last, gentler part, or done
    if (t % 10 === 9) { let far = 0; for (let i = 0; i < x.length; i++) far = Math.max(far, Math.abs(x[i] - before[i])); if (far < 0.02) { if (t >= rounds * 0.7) break; t = Math.ceil(rounds * 0.7) - 1 } before = x.slice() }
  }
  for (let t = 0, was = Infinity; t < 3000; t++) {
    const worst = push(0.01); if (worst < 0.05) break
    if (t % 250 === 249) { if (worst > was * 0.6) break; was = worst } // it isn't getting there, so there's no room
  }
  for (let i = 0; i < x.length; i++) out[i] = x[i]
  return out
}
