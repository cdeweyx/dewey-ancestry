// Where everyone stands on the opening. It reads the family file and writes numbers only: no names, no dates.
// There are two arrangements of the same people. In the tree, distance from You is generations. On the map, distance is
// years and everyone is in the country they lived in, as near their real spot as they can be without family lines crossing.
const PER = 0.1165, NOW = 2010 // a year on the map, the same as the flight
export const zOf = (year) => (NOW - year) * PER
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
// The flight's own three maps: [lat, lon, squeeze, turn, scale x, scale z, x, z]
const LAND = [[40, -75, 0.766044443118978, 58, 85, 62, -8, 31.5], [50, -4, 0.5807029557109398, 0, 47, 27, 3, 31.5], [58, 8, 0.46947156278589086, 20, 38, 32, 19, 13.6]]
export const landOf = (la, lo) => (lo < -50 ? 0 : lo < 2.4 && la > 49 && la < 61.5 && lo > -11 ? 1 : lo > 4 && lo < 32 && la > 54.5 ? 2 : -1)
const across = (l, la, lo) => { const [a, b, c, t, kx, kz, ox, oz] = LAND[l], X = (lo - b) * c * 111.3, Y = (la - a) * 111.3, r = (t * Math.PI) / 180, x = (X * Math.cos(r) - Y * Math.sin(r)) / kx + ox, z = (X * Math.sin(r) + Y * Math.cos(r)) / kz + oz; return l ? x : x + 7 * (1 - ss(6, 32, z)) }
// Without the map's own coastline (the made-up family has no map), each country is a plain strip.
const STRIP = [() => [-24, -3], () => [-3, 7], () => [12, 24]]
const NEAR = {
  wide: { you: -9.6, off: [[-4.9, 7.6], [-4.7, 4.5], [-2.3, 2.3]], z: [1.2, 5.7, 9.6, 12.2, 14.2] },
  tall: { you: -6.4, off: [[-5.4, 5.6], [-2.8, 2.7], [-1.3, 1.3]], z: [-5.2, 1.6, 8.4, 12.2, 14.6] },
}
const B = 0.5
export function layout(family, { shape = 'wide', inland = null, rounds = 6000 } = {}) {
  const near = NEAR[shape]
  const P = family.people.filter((p) => p.back !== null && p.back !== undefined).sort((a, b) => a.back - b.back).map((raw) => ({ id: raw.id, g: raw.back, raw, up: [], kid: null }))
  const by = new Map(P.map((p) => [p.id, p])), again = []
  for (const p of P) {
    for (const q of p.raw.parents ?? []) {
      const a = q.id && by.get(q.id)
      if (!a) continue
      const story = q.label ? q.label === 'Family story' : (a.raw.proof?.level ?? 'solid') !== 'solid'
      if (a.kid) { again.push({ p: a, c: p, story }); continue }
      Object.assign(a, { kid: p, role: q.role, story }); p.up.push(a)
    }
    // A missing parent of somebody close is a real place in the tree, so it's kept as an empty one.
    if (p.g < 2 && p.g > 0) for (const role of ['father', 'mother']) if (!p.up.some((a) => a.role === role) && p.up.length === 1 && p.up[0].role !== role) { const gap = { id: `gap-${p.id}-${role}`, g: p.g + 1, gap: true, raw: { places: [] }, up: [], kid: p, role, story: false }; p.up.push(gap); P.push(gap); by.set(gap.id, gap) }
  }
  P.sort((a, b) => a.g - b.g)
  if (P[0].up.length === 2 && P[0].up.every((a) => a.role === 'parent')) { P[0].up[0].side = 0; P[0].up[1].side = 1 }
  const side = (a) => a.side ?? (a.role === 'father' ? 0 : a.role === 'mother' ? 1 : 0)
  // years, country and how many people stand behind each one
  for (const p of P) {
    const spot = (p.raw.places ?? []).find((s) => s.lat != null && landOf(s.lat, s.lon) >= 0)
    p.land = spot && p.g > 3 ? landOf(spot.lat, spot.lon) : p.kid && p.g > 3 ? p.kid.land : 0
    p.want = spot && landOf(spot.lat, spot.lon) === p.land ? across(p.land, spot.lat, spot.lon) : null
    p.placed = !!spot
    const y = p.raw.born?.year ?? (p.raw.died ? p.raw.died.year - 60 : p.kid ? p.kid.year - 30 : 1990)
    p.year = y; p.guess = !p.raw.born
    p.z = p.g < 4 ? near.z[p.g] : Math.max(zOf(y), near.z[4] - (p.g < 5 ? 0 : -1.4))
  }
  for (const p of [...P].reverse()) p.n = (p.gap ? 0 : 1) + p.up.reduce((s, a) => s + a.n, 0)
  P[0].x = near.you; P[0].fix = true
  for (const p of P) if (p.g > 0 && p.g < 4) { p.x = p.kid.x + near.off[p.g - 1][side(p)]; p.fix = true }
  for (const p of P) p.want = p.fix ? p.x : p.want ?? (p.kid.land === p.land ? p.kid.want : STRIP[p.land]()[0] + 3)

  // ---- one order, left to right, for both arrangements
  const mean = (p, here) => { let s = 0, n = 0; (function go(q) { if (here && q.land !== p.land) return; s += q.want; n++; q.up.forEach(go) })(p); return s / n }
  const sorted = (p, here) => p.up.filter((q) => !here || q.land === p.land).sort((a, b) => (p.g < 3 || (a.kid.fix && a.fix) ? side(a) - side(b) : mean(a, here) - mean(b, here)))
  let n = 0
  const roots = P.filter((p) => !p.kid || p.kid.land !== p.land).sort((a, b) => a.land - b.land || mean(a, true) - mean(b, true))
  const walk = (p) => { p.o = n++; p.right = sorted(p, true); p.right.forEach(walk) }
  roots.forEach(walk)

  // ---- the map
  const edge = (l, z) => {
    if (!inland) return STRIP[l](z)
    const lo = [-26, -6.6, z < 30 ? 6.5 : 12.4][l], hi = [6.5, z < 30 ? 12 : 14, 30][l]
    let a = 0, b = 0, k = 0
    for (let d = -2; d <= 2; d += 0.5) { let s = null, e = 0; for (let x = lo; x <= hi; x += 0.125) if (inland(x, z + d) > 0.06) { s ??= x; e = x } if (s !== null && e - s >= 1) { a += s; b += e; k++ } }
    return k ? [a / k, b / k] : STRIP[l](z)
  }
  const rows = [0, 1, 2].map(() => new Map()), put = (l, b, o) => { if (!rows[l].has(b)) rows[l].set(b, []); rows[l].get(b).push(o) }
  const wide = (q) => (0.75 * Math.sqrt(q) + 1.2) / 24
  for (const p of P) {
    put(p.land, Math.round(p.z / B), { a: p, b: p, wa: 1, o: p.o, w: wide(p.n) })
    const c = p.kid; if (!c || c.land !== p.land) continue
    const m = (c.z + p.z) / 2, seen = new Set([Math.round(p.z / B), Math.round(c.z / B)])
    for (let i = 1; i < 60; i++) { const t = i / 60, s = 1 - t, b0 = s ** 3, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t ** 3, k = Math.round((b0 * c.z + b1 * (c.z + (m - c.z) * 1.1) + b2 * (p.z + (m - p.z) * 1.1) + b3 * p.z) / B); if (seen.has(k)) continue; seen.add(k); put(p.land, k, { a: c, b: p, wa: b0 + 0.9 * b1 + 0.1 * b2, o: p.o, w: wide(p.n) }) }
  }
  const edges = rows.map((M, l) => new Map([...M.keys()].map((b) => [b, edge(l, b * B)])))
  for (const M of rows) for (const a of M.values()) a.sort((p, q) => p.o - q.o)
  // Start from a packing that's already in order, stretched to the country's width at each year, so nobody ever has to swap sides.
  const pack = (p, up) => {
    const me = new Map(), at = [], all = new Map()
    for (const k of up(p)) { const c = pack(k, up); let d = 0; for (const [b, [lo]] of c) if (all.has(b)) d = Math.max(d, all.get(b)[1] + 1 - lo); at.push(d); for (const [b, [lo, hi]] of c) { const q = all.get(b); all.set(b, q ? [q[0], hi + d] : [lo + d, hi + d]) } }
    const mid = at.length ? (at[0] + at.at(-1)) / 2 : 0
    up(p).forEach((k, i) => (k.rel = at[i] - mid))
    for (const [b, [lo, hi]] of all) me.set(b, [lo - mid, hi - mid])
    const z0 = p.kid && p.kid.land === p.land ? p.kid.z : p.z
    for (let b = Math.round(z0 / B); b <= Math.round(p.z / B); b++) me.set(b, [0, 0])
    return me
  }
  const spread = (p, u) => { p.u = u; p.right.forEach((k) => spread(k, u + k.rel)) }
  for (const l of [0, 1, 2]) {
    const all = new Map()
    for (const r of roots.filter((q) => q.land === l)) { const c = pack(r, (q) => q.right); let d = 0; for (const [b, [lo]] of c) if (all.has(b)) d = Math.max(d, all.get(b)[1] + 1 - lo); for (const [b, [lo, hi]] of c) { const q = all.get(b); all.set(b, q ? [q[0], hi + d] : [lo + d, hi + d]) } spread(r, d) }
    const m = P.filter((p) => p.land === l), lo = Math.min(...m.map((p) => p.u)), hi = Math.max(...m.map((p) => p.u))
    for (const p of m) if (!p.fix) { const [a, b] = edge(l, p.z); p.x = a + 0.3 + (b - a - 0.6) * ((p.u - lo) / Math.max(1, hi - lo)) }
  }
  for (let k = 0; k < rounds; k++) {
    const f = k / rounds, pull = 0.01 * (f < 0.7 ? 1 : Math.max(0, 1 - (f - 0.7) / 0.2)) * Math.min(1, k / 600)
    for (const p of P) { if (p.fix) continue; p.x += (p.want - p.x) * pull * (p.g < 8 ? 0.15 : 0.8); if (p.kid.land === p.land) p.x += (p.kid.x - p.x) * pull * (p.g < 9 ? 1.4 : 0.7) }
    for (const [l, M] of rows.entries()) for (const [b, a] of M) {
      const [lo, hi] = edges[l].get(b), w = hi - lo, need = a.reduce((s, i) => s + i.w + 0.16, 0), sq = Math.min(1, (w / need) * 0.75), close = b * B < 22 ? 1 + (22 - b * B) * 0.05 : 1
      const move = (o, d) => { d = clamp(d, -0.5, 0.5); if (o.a === o.b) { if (!o.a.fix) o.a.x += d; return } const wa = o.a.fix ? 0 : o.wa, wb = o.b.fix ? 0 : 1 - o.wa, s = wa * wa + wb * wb; if (s < 0.02) return; o.a.x += (d * wa / s) * 0.9; o.b.x += (d * wb / s) * 0.9 }
      for (let j = 0; j < a.length; j++) {
        const i = a[j], X = i.wa * i.a.x + (1 - i.wa) * i.b.x
        if (X < lo + 0.12) move(i, (lo + 0.12 - X) * 0.25); if (X > hi - 0.12) move(i, (hi - 0.12 - X) * 0.25)
        if (!j) continue
        const h = a[j - 1], Y = h.wa * h.a.x + (1 - h.wa) * h.b.x, alone = h.a === h.b && i.a === i.b && i.a.g < 6 ? 0.55 * close : 0.16
        const sib = h.a === i.a && h.a !== h.b && i.a !== i.b ? Math.min(1, (1 - Math.min(h.wa, i.wa)) * 1.5) : 1, d = ((h.w + i.w) / 2 + alone) * sq * sib - (X - Y)
        if (d > 0.004) { const part = h.b.n > i.b.n * 3 ? 0.25 : h.b.n * 3 < i.b.n ? 0.75 : 0.5; move(h, -d * part * 0.6); move(i, d * (1 - part) * 0.6) }
      }
    }
  }

  // ---- the tree: an angle, by how many ends each branch has, and a distance by generation
  const ends = (p) => (p.ends ??= p.up.length ? p.up.reduce((s, a) => s + ends(a), 0) : 1), far = Math.max(...P.map((p) => p.g)), first = [0, 0.158, 0.305, 0.4, 0.475]
  // The closest two generations get room for a face each, however few people stand behind them.
  const roomy = (g, v) => { const least = [0.375, 0.27][g], all = v.reduce((s, x) => s + x, 0); if (!least || v.length < 2) return v; const small = Math.min(...v) / all; return small >= least ? v : v.map((x) => (x / all === small ? least : 1 - least)) }
  const turn = (p, lo, hi) => { p.a = p.g ? (lo + hi) / 2 : 0.5; p.r = p.g < first.length ? first[p.g] : 0.475 + 0.525 * ((p.g - 4) / Math.max(1, far - 4)) ** 0.92; const up = sorted(p, false), v = roomy(p.g, up.map((a) => ends(a) ** 0.8)), all = v.reduce((s, x) => s + x, 0); let x = lo; up.forEach((a, i) => { const w = ((hi - lo) * v[i]) / all; turn(a, x, x + w); x += w }) }
  turn(P[0], 0, 1)
  return { people: P, again }
}

/** The numbers the screen needs, small and with no names in them. Links point from a person to the one below them. */
export const packed = ({ people }) => { const at = new Map(people.map((p, i) => [p, i])), r = (v, k = 1000) => Math.round(v * k) / k; return people.map((p) => [p.gap ? '' : p.id, p.kid ? at.get(p.kid) : -1, p.g, r(p.x), r(p.z), r(p.a, 1e4), r(p.r, 1e4), p.n, (p.story ? 1 : 0) | (p.gap ? 2 : 0) | (p.kid && p.kid.land !== p.land ? 4 : 0), p.land]) }
