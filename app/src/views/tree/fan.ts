// The fan: only the people Conor comes from, one ring for each generation, with a color for each grandparent's side.
import type { Kin, Slot } from './kin.ts'
import { faceSize, isStory, type Room } from './layout.ts'
import { look, nameSize, twoHalves, twoLines, wide } from './look.ts'
import type { Label, Node, Scene, Wedge } from './scene.ts'

export interface FanNode extends Node { wedge: Wedge; /** its color before it pales */ tint: string; /** all we have for this step is a family story */ story: boolean }
export interface FanScene extends Scene { cx: number; cy: number; /** the whole circle, with no names in it */ wheel: boolean; far: number; last: number; /** the angle the first piece starts at */ start: number }

/** Half a circle on a computer, so every name stays the right way up. The whole wheel on a phone, where a thumb finds the names. */
export function fanLayout(kin: Kin, room: Room, wheel = false): FanScene {
  const turn = wheel ? Math.PI * 2 - 0.024 : Math.PI, kids = (s: Slot) => [s.left, s.right].filter((x): x is Slot => !!x)
  // Every grandparent we know gets the same share. Past them, a branch with more people on it gets more.
  const ends = new Map<Slot, number>(), count = (s: Slot): number => { const n = kids(s).reduce((a, k) => a + count(k), 0) || 1; ends.set(s, n); return n }
  count(kin.you)
  // `even` is how much of the room is shared out equally at each step, and the rest goes by how many people are on each branch
  const share = (s: Slot, all: number, n: number): number => { if (s.back === 1) return Math.max(1, kids(s).length); const evens = wheel ? look.wheelEven : look.fanEven, even = evens[Math.min(s.back - 1, evens.length) - 1]; return even / n + ((1 - even) * ends.get(s)! ** 0.7) / all }
  const split = (s: Slot, a0: number, a1: number, each: (s: Slot, a0: number, a1: number) => void) => { const ks = kids(s), all = ks.reduce((n, q) => n + ends.get(q)! ** 0.7, 0), sum = ks.reduce((n, q) => n + share(q, all, ks.length), 0); let at = a0; for (const q of ks) { const next = at + (a1 - a0) * (share(q, all, ks.length) / sum); each(q, at, next); at = next } }
  const last = kin.slots.at(-1)!.back, W = room.width - room.side * 2, H = room.height - room.top - room.bottom, edge: number[] = []; let ringsFor: (more: number) => number[] | null = () => null, k = 1, cx = room.width / 2, cy: number, start = 0
  if (wheel) {
    // The sides' names need their ring as it is. The rings past it are as big as the screen lets them be, and the whole wheel is turned and moved until nothing is cut
    const [hole, near, side] = look.wheel, m = Math.min(1, Math.min(W, H) / 2 / (hole + near + side + 26)), out = (n: number) => look.wheelOut[Math.min(n - 3, look.wheelOut.length - 1)], reach = new Map<number, number>()
    const see = (s: Slot, a0: number, a1: number) => { if (s.back) for (let i = 0; i <= 3; i++) { const q = Math.round((a0 + ((a1 - a0) * i) / 3) * 60); reach.set(q, Math.max(reach.get(q) ?? 0, s.back)) } split(s, a0, a1, see) }; see(kin.you, 0, turn)
    const ringsAt = (z: number) => { const r = [hole * m, (hole + near) * m, (hole + near + side) * m]; for (let n = 3; n <= last; n++) r.push(r[n - 1] + out(n) * m * z); return r }
    const boxAt = (z: number, a: number) => { const r = ringsAt(z), b = { x0: -r[0], x1: r[0], y0: -r[0], y1: r[0] }; for (const [q, back] of reach) { const t = q / 60 + a, x = -Math.cos(t) * r[Math.min(back, last)], y = -Math.sin(t) * r[Math.min(back, last)]; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y) } return b }
    let most = 0
    for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + 0.012 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.05; let lo = 0.1, hi = 2; for (let j = 0; j < 12; j++) { const z = (lo + hi) / 2, b = boxAt(z, a); if (b.x1 - b.x0 <= W && b.y1 - b.y0 <= H) lo = z; else hi = z } if (lo > most + 0.004) { most = lo; start = a } }
    const b = boxAt(most, start); edge.push(...ringsAt(most)); cx = room.side - b.x0 + (W - (b.x1 - b.x0)) / 2; cy = room.top - b.y0 + (H - (b.y1 - b.y0)) / 2
  } else {
    // On a small screen the rings with names in them keep their depth, and the ones past them give it up
    const low = look.conor + look.underFace + look.conorName, tight = Math.min(1, Math.max(0.45, (H - low - 10) / 590)), thick = (n: number) => look.rings[Math.min(n, look.rings.length) - 1] * (n > 5 ? tight ** 3 : 1)
    let far = look.hole; for (let n = 1; n <= last; n++) far += thick(n)
    k = Math.min(1.35, W / 2 / far, (H - low - 10) / far); cy = room.height - room.bottom - low * Math.min(1, k) - Math.max(0, H - low * Math.min(1, k) - far * k) * 0.3
    // `more` is how much deeper the rings with names in them get, out of the ones past them
    const deep = look.fanNames.length, inner = Array.from({ length: Math.min(deep, last) }, (_, i) => thick(i + 1)).reduce((a, b) => a + b, 0), outer = far - look.hole - inner
    ringsFor = (more) => { const less = outer ? Math.max(0.4, 1 - (inner * (more - 1)) / outer) : 1, out = [look.hole * k]; for (let n = 1; n <= last; n++) out.push(out[n - 1] + thick(n) * k * (n <= deep ? more : less)); return out[last] <= far * k + 0.5 ? out : null }
    edge.push(...ringsFor(1)!)
  }

  // One color for each grandparent we know. A parent with two of them gets the one in between, and with one gets that one's.
  const known = [...new Set(kin.slots.flatMap((s) => (s.branch === null ? [] : [s.branch])))].sort((a, b) => a - b), tintOf = (s: Slot): string => {
    if (s.branch !== null) return look.sides[known.indexOf(s.branch) % look.sides.length]
    const on = [...new Set(kids(s).map(tintOf))]; return on.length === 1 ? on[0] : on.length ? look.both : look.sides[3]
  }

  const nodes: FanNode[] = [], spot = (r: number, a: number): [number, number] => [cx - Math.cos(a) * r, cy - Math.sin(a) * r]
  const wedges = new Map<Slot, Wedge>(), cut = (s: Slot, a0: number, a1: number) => { wedges.set(s, s.back ? { a0, a1, r0: edge[s.back - 1], r1: edge[s.back] } : { a0, a1, r0: 0, r1: edge[0] }); split(s, a0, a1, cut) }
  cut(kin.you, start, start + turn)

  interface Put { lines: string[]; size: number; w: number; h: number; face: number; at: Spot }
  const put = (s: Slot, lines: string[], size: number, face: number, spare = wheel ? 5 : 3): Put => { const each = lines.map((t) => wide(t, size, s.person.name.known ? 'name' : 'plain')), w = Math.max(...each), h = lines.length * size * look.lead; return { lines, size, w, h, face, at: roomFor(wedges.get(s)!, each, h, face, s.back <= 4, spare) } }
  const best = (all: Put[]) => all.reduce((a, b) => (b.at.z < a.at.z * 0.98 ? b : a)), said = new Map<Slot, Put>()
  // Everybody in the first four rings is named from the start, each ring at one size and none bigger than the ring inside it. A phone's wheel names the three sides.
  /** Names everybody in those rings, and says how big each ring's names came out, with a little taken off for anybody whose name had to be cut short. */
  const nameAll = (spare: number, least: number[] = []): number[] => {
    let top = 99; const got: number[] = []; said.clear()
    for (let back = wheel ? 2 : 1; back <= (wheel ? 2 : look.fanNames.length); back++) {
      const full = Math.min(top, wheel ? look.wheelName : look.fanNames[back - 1]), face = (s: Slot) => (wheel || back > 2 ? 0 : faceSize(s.person, look.fanFaces[back - 1] * Math.min(1, k)))
      // on one line or two, and without a middle name before anything smaller
      const ways = (s: Slot, size: number, pic: boolean) => {
        const name = kin.name(s.person), two = s.person.name.known ? twoLines(name) : twoHalves(name), short = s.person.name.known && two.length > 1 ? [two[0].split(' ')[0], two[1]] : two, f = pic ? face(s) : 0
        let last: Put | null = null; for (const lines of wheel ? [two] : back > 2 ? [two, short] : [[name], two, short]) { last = put(s, lines, size, f, spare); if (last.at.z === 1) return last } return last!
      }
      const row = kin.slots.filter((s) => s.back === back), sizes: [number, boolean][] = []
      for (const pic of [true, false]) for (let size = full; size >= look.fanLeast; size -= 0.5) sizes.push([size, pic])
      for (const [size, pic] of sizes) {
        if (size - (pic ? 0 : 5) < (least[got.length] ?? 0) - 0.01) return []
        const all: (readonly [Slot, Put])[] = [], end = !pic && size - 0.5 < look.fanLeast
        for (const s of row) { const q = ways(s, size, pic); all.push([s, q]); if (!end && q.at.z > 1) break }
        if (!end && all.at(-1)?.[1].at.z! > 1) continue
        // A name that can't go in even at the smallest size is said shorter, and never left out: the first name, then "B. Merrow", then the initials
        let cut = 0
        for (const [s, q] of all) { said.set(s, q); if (q.at.z > 1 && s.person.name.known) { cut++; const w = twoLines(kin.name(s.person)), first = w[0].split(' ')[0], last = w[1] ?? '', less = [[first], [`${first[0]}.`, last], [`${first[0]}. ${last.slice(0, 1)}.`]].filter((l) => last || l.length < 2).map((l) => put(s, l, size, 0, spare)).find((q) => q.at.z === 1); if (less) said.set(s, less) } }
        top = size; got.push(size - cut - (pic ? 0 : 5)); break
      }
    }
    return got
  }
  if (wheel) nameAll(5)
  else {
    // A name keeps 8px clear of its slice's edges. Where that would make names smaller, their rings get deeper instead. After that they may be a pixel smaller, and only then nearer
    const most = nameAll(look.fanClear[1]), lay = (rings: number[]) => { edge.splice(0, edge.length, ...rings); cut(kin.you, start, start + turn) }
    let done = false
    for (const less of [0, 1]) for (let more = 1; !done && more < 1.31; more += 0.05) { const rings = ringsFor(more); if (!rings) break; lay(rings); const least = most.map((v) => v - less), got = nameAll(look.fanClear[0], least); done = got.length === most.length && got.every((v, i) => v >= least[i] - 0.01) }
    if (!done) { lay(ringsFor(1)!); nameAll(look.fanClear[1]) }
  }
  for (const s of kin.slots) {
    const p = s.person, w = wedges.get(s)!, plain = !p.name.known
    let [x, y] = s.back ? spot((w.r0 + w.r1) / 2, (w.a0 + w.a1) / 2) : [cx, cy], label: Label | null = null, from = 1, r = 0
    if (!s.back) { r = faceSize(p, wheel ? edge[0] * 0.92 : look.conor * Math.min(1, k)); label = wheel ? { lines: [], face: 'name', size: look.conorName, at: 'under', w: 0, h: 0 } : { lines: [kin.name(p)], face: 'name', size: look.conorName, at: 'under', w: wide(kin.name(p), look.conorName), h: look.conorName * look.lead } }
    // further back, a name shows once somebody's come close enough
    else if (said.has(s) || !wheel) { const name = kin.name(p), two = twoLines(name), q = said.get(s) ?? best([put(s, two, look.fanDeep, 0), ...(two.length > 1 ? [put(s, [name], look.fanDeep, 0)] : [])]); if ((from = q.at.z) < 60) { r = q.face; const at = [cx + q.at.x, cy + q.at.y]; [x, y] = r ? [at[0], at[1] - (q.h + look.fanGap) / 2] : at; label = { lines: q.lines, face: plain ? 'plain' : 'name', size: q.size, at: 'piece', w: q.w, h: q.h, dx: 0, dy: r ? r + look.fanGap + q.h / 2 : 0 } } }
    nodes.push({ key: s.key, id: p.id, kind: r ? 'face' : s.back ? 'twig' : 'name', x, y, r, slot: s, branch: s.branch, label, from, out: s.child?.key ?? null, wedge: w, tint: s.back ? tintOf(s) : look.wall, story: isStory(s) })
  }
  const zoom = wheel ? 1 : Math.max(3, ...nodes.filter((n) => n.label).map((n) => n.from)) * 1.1
  return { mode: 'fan', focus: kin.you.key, nodes, links: [], over: [], width: room.width, height: room.height, zoom, fits: true, cx, cy, wheel, far: edge[last], last, start }
}

const steps = (by: number) => { const out = [0]; for (let v = by; v < 0.37; v += by) out.push(-v, v); return out }, COARSE = steps(0.08), FINE = steps(0.03)
interface Spot { z: number; x: number; y: number }
/** How close somebody has to come before a name, standing upright, has room in a piece, and where its middle goes from the middle of the fan. A picture goes over the name. */
function roomFor(w: Wedge, lines: number[], tall: number, face: number, fine = false, spare = 3): Spot {
  // letters fill less than the line they stand on
  const high = tall * 0.86, all = high + (face ? face * 2 + look.fanGap : 0), sides = [[-Math.sin(w.a0), Math.cos(w.a0)], [Math.sin(w.a1), -Math.cos(w.a1)]]
  const fits = (x: number, y: number, z: number) => {
    const t = (face ? 1 : nameSize(1, z)) / z, pad = spare / z, hh = (all / 2) * t, f = face * t, one = (high * t) / lines.length, boxes = lines.map((v, i) => [x - (v / 2) * t, x + (v / 2) * t, y + hh - one * (lines.length - i), y + hh - one * (lines.length - i - 1)]); if (face) boxes.push([x - f * 0.8, x + f * 0.8, y - hh, y - hh + f * 2])
    for (const [x0, x1, y0, y1] of boxes) {
      if (Math.hypot(Math.max(x0, Math.min(0, x1)), Math.max(y0, Math.min(0, y1))) < w.r0 + pad || Math.max(Math.hypot(x0, y0), Math.hypot(x1, y0), Math.hypot(x0, y1), Math.hypot(x1, y1)) > w.r1 - pad) return false
      for (const [nx, ny] of sides) for (const px of [x0, x1]) for (const py of [y0, y1]) if (-px * nx - py * ny < pad) return false
    }
    return true
  }
  let best = { z: 99, x: 0, y: 0, off: 1e9 }
  for (const da of fine ? FINE : COARSE) for (const dr of fine ? FINE : COARSE) {
    if (Math.abs(dr) > 0.24) continue
    const a = w.a0 + (w.a1 - w.a0) * (0.5 + da), r = w.r0 + (w.r1 - w.r0) * (0.5 + dr), x = -Math.cos(a) * r, y = -Math.sin(a) * r, off = Math.hypot(da * (w.a1 - w.a0) * r, dr * (w.r1 - w.r0))
    if (best.z === 1 && off >= best.off) continue
    if (!fits(x, y, best.z * 0.97)) continue
    if (fits(x, y, 1)) { if (best.z > 1 || off < best.off) best = { z: 1, x, y, off }; continue }
    if (best.z === 1 || face) continue
    let lo = 0, hi = Math.log(best.z); for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (fits(x, y, Math.exp(m))) hi = m; else lo = m } best = { z: Math.exp(hi), x, y, off }
  }
  return best
}

/** Whose piece a point is in. `near` also takes the closest one, for a thumb just past the edge. */
export function pieceAt(s: FanScene, x: number, y: number, near = false): FanNode | null {
  const dx = x - s.cx, dy = y - s.cy, r = Math.hypot(dx, dy); let a = Math.atan2(-dy, -dx); if (s.wheel && a < s.start) a += Math.PI * 2
  let best: FanNode | null = null
  for (const n of s.nodes as FanNode[]) { if (!n.slot?.back || a < n.wedge.a0 || a >= n.wedge.a1) continue; if (r >= n.wedge.r0 && r < n.wedge.r1) return n; if (near && r >= n.wedge.r1 && (!best || n.wedge.r1 > best.wedge.r1)) best = n }
  return best
}

/** How far out the family goes in each direction. */
export function skyOver(s: FanScene): (a: number) => number {
  const N = 180, out = new Float64Array(N + 1), at = (a: number) => Math.round((a / Math.PI) * N)
  for (const n of s.nodes as FanNode[]) if (n.slot?.back) for (let i = Math.max(0, Math.floor((n.wedge.a0 / Math.PI) * N)); i <= Math.min(N, Math.ceil((n.wedge.a1 / Math.PI) * N)); i++) out[i] = Math.max(out[i], n.wedge.r1)
  return (a) => (a < 0 || a > Math.PI ? look.conor * 2 : Math.max(out[at(a)], look.conor * 2))
}
