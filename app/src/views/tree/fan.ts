// The fan: only the people Conor comes from, one ring for each generation, with a color for each grandparent's side.
import type { Kin, Slot } from './kin.ts'
import { faceSize, isStory, type Room } from './layout.ts'
import { look, nameSize, twoLines, wide } from './look.ts'
import type { Label, Node, Scene, Wedge } from './scene.ts'

export interface FanNode extends Node { wedge: Wedge; /** its color before it pales */ tint: string; /** all we have for this step is a family story */ story: boolean }
export interface FanScene extends Scene { cx: number; cy: number; /** the whole circle, with no names in it */ wheel: boolean; far: number; last: number }

/** Half a circle on a computer, so every name stays the right way up. The whole wheel on a phone, where a thumb finds the names. */
export function fanLayout(kin: Kin, room: Room, wheel = false): FanScene {
  const turn = wheel ? Math.PI * 2 - 0.03 : Math.PI, kids = (s: Slot) => [s.left, s.right].filter((x): x is Slot => !!x)
  // Every grandparent we know gets the same share. Past them, a branch with more people on it gets more.
  const ends = new Map<Slot, number>(), count = (s: Slot): number => { const n = kids(s).reduce((a, k) => a + count(k), 0) || 1; ends.set(s, n); return n }
  count(kin.you)
  const share = (s: Slot): number => (s.back === 1 ? Math.max(1, kids(s).length) : s.back === 2 ? 1 : ends.get(s)! ** look.fanShare[Math.min(s.back - 3, look.fanShare.length - 1)])
  const last = kin.slots.at(-1)!.back, rings = wheel ? look.wheel : look.rings, thick = (n: number) => rings[Math.min(n, rings.length) - 1], hole = wheel ? look.wheelHole : look.hole
  let far = hole; for (let n = 1; n <= last; n++) far += thick(n)
  const W = (room.width - room.side * 2) / 2, H = room.height - room.top - room.bottom, low = look.conor + look.underFace + look.conorName
  const k = wheel ? Math.min(W, H / 2) / far : Math.min(1.35, W / far, (H - low - 20) / far), cx = room.width / 2, cy = wheel ? room.top + H / 2 : room.height - room.bottom - low * Math.min(1, k) - Math.max(0, H - low * Math.min(1, k) - far * k) * 0.3
  const edge = [hole * k]; for (let n = 1; n <= last; n++) edge.push(edge[n - 1] + thick(n) * k)

  // One color for each grandparent we know. A parent with two of them gets the one in between, and with one gets that one's.
  const known = [...new Set(kin.slots.flatMap((s) => (s.branch === null ? [] : [s.branch])))].sort((a, b) => a - b), tintOf = (s: Slot): string => {
    if (s.branch !== null) return look.sides[known.indexOf(s.branch) % look.sides.length]
    const on = [...new Set(kids(s).map(tintOf))]; return on.length === 1 ? on[0] : on.length ? look.both : look.sides[3]
  }

  const nodes: FanNode[] = [], spot = (r: number, a: number): [number, number] => [cx - Math.cos(a) * r, cy - Math.sin(a) * r]
  const put = (s: Slot, a0: number, a1: number) => {
    const p = s.person, w: Wedge = s.back ? { a0, a1, r0: edge[s.back - 1], r1: edge[s.back] } : { a0, a1, r0: 0, r1: edge[0] }
    let [x, y] = s.back ? spot((w.r0 + w.r1) / 2, (a0 + a1) / 2) : [cx, cy], label: Label | null = null, from = 1, r = 0
    if (s.back && !wheel) {
      const name = kin.name(p), plain = !p.name.known, full = look.fanNames[Math.min(s.back, look.fanNames.length) - 1], face = s.back <= 2 ? faceSize(p, look.fanFaces[s.back - 1] * Math.min(1, k)) : 0
      const said = (size: number) => (lines: string[]) => ({ lines, size, w: Math.max(...lines.map((t) => wide(t, size, plain ? 'plain' : 'name'))), h: lines.length * size * look.lead })
      const ways = (twoLines(name).length > 1 ? (s.back <= 2 ? [[name], twoLines(name)] : [twoLines(name), [name]]) : [[name]])
      const tried = (f: number, size: number) => ways.map(said(size)).map((l) => ({ l, f, at: roomFor(w, l.w, l.h, f) })), better = (a: Tried, b: Tried) => (b.at.z < a.at.z * 0.98 ? b : a); type Tried = ReturnType<typeof tried>[number]
      let best = [...(face ? tried(face, full) : []), ...tried(0, full)].reduce(better)
      // a little smaller, if that's what it takes to be there from the start
      for (let size = full - 1; best.at.z > 1 && size >= look.fanLeast; size--) { const b = tried(0, size).reduce(better); if (b.at.z === 1 || size === look.fanLeast) best = better(best, b) }
      if ((from = best.at.z) < 60) { r = best.f; const c = [cx + best.at.x, cy + best.at.y]; [x, y] = r ? [c[0], c[1] - (best.l.h + look.fanGap) / 2] : c; label = { lines: best.l.lines, face: plain ? 'plain' : 'name', size: best.l.size, at: 'piece', w: best.l.w, h: best.l.h, dx: 0, dy: r ? r + look.fanGap + best.l.h / 2 : 0 } }
    } else if (!s.back) { r = faceSize(p, wheel ? edge[0] * 0.92 : look.conor * Math.min(1, k)); label = wheel ? { lines: [], face: 'name', size: look.conorName, at: 'under', w: 0, h: 0 } : { lines: [kin.name(p)], face: 'name', size: look.conorName, at: 'under', w: wide(kin.name(p), look.conorName), h: look.conorName * look.lead } }
    nodes.push({ key: s.key, id: p.id, kind: r ? 'face' : s.back ? 'twig' : 'name', x, y, r, slot: s, branch: s.branch, label, from, out: s.child?.key ?? null, wedge: w, tint: s.back ? tintOf(s) : look.wall, story: isStory(s) })
    const ks = kids(s), sum = ks.reduce((n, q) => n + share(q), 0)
    let at = a0; for (const q of ks) { const next = at + (a1 - a0) * (share(q) / sum); put(q, at, next); at = next }
  }
  put(kin.you, wheel ? -Math.PI / 2 + 0.015 : 0, wheel ? -Math.PI / 2 + 0.015 + turn : turn)
  const zoom = wheel ? 1 : Math.max(3, ...nodes.filter((n) => n.label).map((n) => n.from)) * 1.1
  return { mode: 'fan', focus: kin.you.key, nodes, links: [], over: [], width: room.width, height: room.height, zoom, fits: true, cx, cy, wheel, far: far * k, last }
}

/** How close somebody has to come before a name, standing upright, has room in a piece, and where its middle goes from the middle of the fan. A picture goes over the name. */
function roomFor(w: Wedge, wide: number, high: number, face: number): { z: number; x: number; y: number } {
  const all = high + (face ? face * 2 + look.fanGap : 0), sides = [[-Math.sin(w.a0), Math.cos(w.a0)], [Math.sin(w.a1), -Math.cos(w.a1)]]
  const fits = (x: number, y: number, z: number) => {
    const t = (face ? 1 : nameSize(1, z)) / z, pad = 5 / z, hw = (wide / 2) * t, hh = (all / 2) * t, f = face * t, boxes = face ? [[x - hw, x + hw, y + hh - high * t, y + hh], [x - f * 0.8, x + f * 0.8, y - hh, y - hh + f * 2]] : [[x - hw, x + hw, y - hh, y + hh]]
    for (const [x0, x1, y0, y1] of boxes) {
      if (Math.hypot(Math.max(x0, Math.min(0, x1)), Math.max(y0, Math.min(0, y1))) < w.r0 + pad || Math.max(Math.hypot(x0, y0), Math.hypot(x1, y0), Math.hypot(x0, y1), Math.hypot(x1, y1)) > w.r1 - pad) return false
      for (const [nx, ny] of sides) for (const px of [x0, x1]) for (const py of [y0, y1]) if (-px * nx - py * ny < pad) return false
    }
    return true
  }
  let best = { z: 99, x: 0, y: 0, off: 9 }
  for (const da of [0, -0.12, 0.12, -0.24, 0.24]) for (const dr of [0, -0.1, 0.1, -0.2, 0.2]) {
    const a = w.a0 + (w.a1 - w.a0) * (0.5 + da), r = w.r0 + (w.r1 - w.r0) * (0.5 + dr), x = -Math.cos(a) * r, y = -Math.sin(a) * r, off = Math.abs(da) + Math.abs(dr)
    if (!fits(x, y, best.z * 0.97)) continue
    if (fits(x, y, 1)) { if (best.z > 1 || off < best.off) best = { z: 1, x, y, off }; continue }
    if (best.z === 1 || face) continue
    let lo = 0, hi = Math.log(best.z); for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (fits(x, y, Math.exp(m))) hi = m; else lo = m } best = { z: Math.exp(hi), x, y, off }
  }
  return best
}

/** Whose piece a point is in. `near` also takes the closest one, for a thumb just past the edge. */
export function pieceAt(s: FanScene, x: number, y: number, near = false): FanNode | null {
  const dx = x - s.cx, dy = y - s.cy, r = Math.hypot(dx, dy); let a = Math.atan2(-dy, -dx); if (s.wheel && a < -Math.PI / 2) a += Math.PI * 2
  let best: FanNode | null = null
  for (const n of s.nodes as FanNode[]) { if (!n.slot?.back || a < n.wedge.a0 || a >= n.wedge.a1) continue; if (r >= n.wedge.r0 && r < n.wedge.r1) return n; if (near && r >= n.wedge.r1 && (!best || n.wedge.r1 > best.wedge.r1)) best = n }
  return best
}
