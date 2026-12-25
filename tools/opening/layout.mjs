// Where everyone stands on the opening. It reads the family file and writes numbers only: no names, no dates.
// Up the screen is years, and everyone is in the country they lived in, as near their real spot as they can be without
// family lines crossing.
const PER = 0.1165, NOW = 2010 // a year on the map, the same as the flight
export const zOf = (year) => (NOW - year) * PER
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
// The flight's own three maps: [lat, lon, squeeze, turn, scale x, scale z, x, z]
const LAND = [[40, -75, 0.766044443118978, 58, 85, 62, -8, 31.5], [50, -4, 0.5807029557109398, 0, 47, 27, 3, 31.5], [58, 8, 0.46947156278589086, 20, 38, 32, 19, 13.6]]
export const landOf = (la, lo) => (lo < -50 ? 0 : lo < 2.4 && la > 49 && la < 61.5 && lo > -11 ? 1 : lo > 4 && lo < 32 && la > 54.5 ? 2 : -1)
const across = (l, la, lo) => { const [a, b, c, t, kx, kz, ox, oz] = LAND[l], X = (lo - b) * c * 111.3, Y = (la - a) * 111.3, r = (t * Math.PI) / 180, x = (X * Math.cos(r) - Y * Math.sin(r)) / kx + ox, z = (X * Math.sin(r) + Y * Math.cos(r)) / kz + oz; return l ? x : x + 7 * (1 - ss(6, 32, z)) }
// Without the map's own coastline (the made-up family has no map), each country is a plain strip.
const STRIP = [() => [-24, -3], () => [-3, 7], () => [12, 24]]
// The closest family stands near where the flight puts it, spread out enough for a face and a name each. They glide to the
// flight's own spots when it takes over. `off` is how far each generation stands to the side of
// the one below: on the outside of the family, then on the inside. `beside` is where a brother or sister goes.
const NEAR = {
  wide: { west: -26, you: -9.2, off: [[4.9, 4.9], [2.75, 2.75], [1.4, 1.4]], beside: [3.35, -3.95], z: [1.9, 5.3, 8.4, 12.4, 14.2] },
  tall: { west: -18, you: -2.6, off: [[6.65, 6.65], [4.5, 3.75], [1.5, 1.5]], beside: [7, -7.2], z: [10, 10.6, 11.2, 12.4, 14.6] },
}
const B = 0.5
export function layout(family, { shape = 'wide', inland = null, rounds = 6000, face = () => true } = {}) {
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
  // When only one parent is known, they stand right over their child, and nothing marks the other.
  for (const p of P) if (p.g > 0 && p.g < 4) { p.x = p.kid.x + (p.kid.up.some((a) => a.gap) ? 0 : 1) * near.off[p.g - 1][p.g < 2 || side(p) === side(p.kid) ? 0 : 1] * (side(p) ? 1 : -1); p.fix = true }
  for (const p of P) p.want = p.fix ? p.x : p.want ?? (p.kid.land === p.land ? p.kid.want : STRIP[p.land]()[0] + 3)

  // Who stands four back in America keeps their place in the family more than their exact town, the same as in the flight.
  P[0].u = 0.5
  for (const p of P) if (p.kid) { p.u = p.kid.u + (side(p) ? 1 : -1) / 2 ** (p.g + 1); if (p.g === 4 && p.land === 0) p.want = near.you + (p.u - 0.5) * (shape === 'wide' ? 22 : 13) * 0.7 + (p.placed ? 0.3 * (p.want - near.you) : 0) }

  // ---- one order, left to right
  const mean = (p, here) => { let s = 0, n = 0; (function go(q) { if (here && q.land !== p.land) return; s += q.want; n++; q.up.forEach(go) })(p); return s / n }
  const sorted = (p, here) => p.up.filter((q) => !here || q.land === p.land).sort((a, b) => (p.g < 3 || (a.kid.fix && a.fix) ? side(a) - side(b) : mean(a, here) - mean(b, here)))
  let n = 0
  const roots = P.filter((p) => !p.kid || p.kid.land !== p.land).sort((a, b) => a.land - b.land || mean(a, true) - mean(b, true))
  const walk = (p) => { p.o = n++; p.right = sorted(p, true); p.right.forEach(walk) }
  roots.forEach(walk)

  // ---- the map
  const edge = (l, z) => {
    if (!inland) return [Math.max(near.west, STRIP[l](z)[0]), STRIP[l](z)[1]]
    const lo = [near.west, -6.6, z < 30 ? 6.5 : 12.4][l], hi = [6.5, z < 30 ? 12 : 14, 30][l]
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
    for (const p of P) { if (p.fix) continue; p.x += (p.want - p.x) * pull * (p.kid.land !== p.land ? 6 : p.g < 8 ? 0.15 : 0.8); if (p.kid.land === p.land) p.x += (p.kid.x - p.x) * pull * (p.g < 7 ? 5 : p.g < 9 ? 1.4 : 0.7) }
    for (const [l, M] of rows.entries()) for (const [b, a] of M) {
      const [lo, hi] = edges[l].get(b), w = hi - lo, need = a.reduce((s, i) => s + i.w + 0.16, 0), sq = Math.min(1, (w / need) * 0.75), close = b * B < 22 ? 1 + (22 - b * B) * 0.05 : 1
      const move = (o, d) => { d = clamp(d, -0.5, 0.5); if (o.a === o.b) { if (!o.a.fix) o.a.x += d; return } const wa = o.a.fix ? 0 : o.wa, wb = o.b.fix ? 0 : 1 - o.wa, s = wa * wa + wb * wb; if (s < 0.25) return; o.a.x += (d * wa / s) * 0.9; o.b.x += (d * wb / s) * 0.9 }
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
  if (inland) {
    // The same rule as the flight: nobody stands in the sea, so they slide along their own year to the nearest ground.
    const mine = (l, x, z) => inland(x, z) > 0.16 && (x > (z < 30 ? 6.5 : 13) ? 2 : z > 30 && x > -6.6 ? 1 : 0) === l
    for (const p of P) if (p.g > 3) for (let k = 0; k < 100; k++) { const x = [p.want - k * 0.125, p.want + k * 0.125].find((x) => mine(p.land, x, p.z)); if (x !== undefined) { p.want = x; break } if (k === 99) p.want = p.x }
    // Whoever's parents are both overseas stands right above their own child, so the line runs straight up and out over the water.
    for (const p of P) if (p.g > 3 && p.kid.land === p.land && p.up.length && p.up.every((a) => a.land !== p.land)) p.want = Math.max(p.want, p.kid.x + 0.5)
    settle(P)
  }

  // Your brother or sister, and one for each of your parents: only somebody with the same two parents, and a picture.
  const beside = []
  for (const b of P.filter((p) => p.g < 2 && p.up.length === 2 && !p.up.some((a) => a.gap))) {
    const r = (family.relatives ?? []).find((r) => !by.has(r.id) && face(r.id) && b.up.every((a) => (r.parents ?? []).some((q) => q.id === a.id)))
    if (r) beside.push({ id: r.id, g: b.g, raw: r, kid: b, x: b.x + near.beside[b.g] * (b.g && b.side === 1 ? -1 : 1), z: near.z[b.g], n: 0, beside: true, land: 0 })
  }
  for (const p of P) p.face = p.kid && p.kid.land !== p.land && p.g <= 5 && face(p.id)
  return { people: [...P, ...beside], again }
}

/** Everyone goes as close to their real spot as they can without their lines crossing one that they didn't cross before. */
function settle(P) {
  const S = 14, line = (p) => { const c = p.kid, m = (c.z + p.z) / 2, o = []; for (let i = 0; i <= S; i++) { const t = i / S, s = 1 - t, b0 = s ** 3, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t ** 3; o.push((b0 + 0.9 * b1 + 0.1 * b2) * c.x + (0.1 * b1 + 0.9 * b2 + b3) * p.x, b0 * c.z + b1 * (c.z + (m - c.z) * 1.1) + b2 * (p.z + (m - p.z) * 1.1) + b3 * p.z) } return o }
  const own = P.filter((p) => p.kid && p.kid.land === p.land && p.g > 3), turn = (a, b, c, d, e, f) => (c - a) * (f - b) - (d - b) * (e - a)
  // How close two lines come where they share a year. Zero once they cross.
  const gap = (p, q) => {
    if (p === q || p.land !== q.land || q.z < p.kid.z || p.z < q.kid.z || p.kid === q.kid || p === q.kid || q === p.kid) return 9
    const a = p.path, b = q.path; let near = 9
    for (let i = 2; i < a.length; i += 2) for (let j = 2; j < b.length; j += 2) {
      if (b[j + 1] < a[i - 1] || a[i + 1] < b[j - 1]) continue
      if (turn(a[i - 2], a[i - 1], a[i], a[i + 1], b[j - 2], b[j - 1]) * turn(a[i - 2], a[i - 1], a[i], a[i + 1], b[j], b[j + 1]) < 0 && turn(b[j - 2], b[j - 1], b[j], b[j + 1], a[i - 2], a[i - 1]) * turn(b[j - 2], b[j - 1], b[j], b[j + 1], a[i], a[i + 1]) < 0) return 0
      near = Math.min(near, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]))
    }
    return near
  }
  for (const p of own) p.path = line(p)
  const mine = new Map(P.map((p) => [p, own.filter((q) => q === p || q.kid === p)])), room = (v) => { let n = 0; for (const p of v) for (const q of own) { const g = gap(p, q); n += g === 0 ? 50 : g < 0.2 ? 1 : 0 } return n }
  for (let k = 0; k < 3; k++) for (const p of P) {
    if (p.fix || p.g < 4) continue
    const v = mine.get(p), was = p.x, had = room(v)
    for (const t of [1, 0.6, 0.3, 0.12]) { p.x = was + (p.want - was) * t; for (const q of v) q.path = line(q); if (Math.abs(p.x - was) < 0.02 || room(v) <= had) break; p.x = was; for (const q of v) q.path = line(q) }
  }
}

/** The numbers the screen needs, small and with no names in them. Links point from a person to the one below them. */
export const packed = ({ people }) => { const at = new Map(people.map((p, i) => [p, i])), r = (v, k = 1000) => Math.round(v * k) / k; return people.map((p) => [p.gap ? '' : p.id, p.kid ? at.get(p.kid) : -1, p.g, r(p.x), r(p.z), p.n, (p.story ? 1 : 0) | (p.gap ? 2 : 0) | (p.kid && p.kid.land !== p.land ? 4 : 0) | (p.beside ? 8 : 0) | (p.face ? 16 : 0)]) }
