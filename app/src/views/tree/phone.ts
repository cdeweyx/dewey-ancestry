// The tree on a phone. The close family stands at the bottom, both sides alike. Above them it follows one line, a couple to a row, and the page scrolls.
// Everybody whose own line isn't being followed has bare branches over them, and those lead there.
import { firstName } from '../../data/words.ts'
import type { Person } from '../../data/types.ts'
import { lifespan } from '../../data/family.ts'
import { countUp, deep, ups } from './forest.ts'
import { sideSiblings, type Kin, type Slot } from './kin.ts'
import { pressBox, type Box } from './box.ts'
import { faceSize } from './layout.ts'
import { look, twoHalves, twoLines, wide } from './look.ts'
import type { Label, Link, Node, Over, Scene } from './scene.ts'

export interface PhoneScene extends Scene { /** where the page may come to rest: the top of each row */ rests: number[]; /** the line it follows, from Conor up */ walk: Slot[]; you: number }

/** The line through somebody, and then on up whichever parent goes back farthest. */
export function walkThrough(kin: Kin, id: string | null | undefined): Slot[] {
  const to = kin.at(id) ?? kin.slot(id) ?? kin.you, out: Slot[] = []; for (let s: Slot | null = to; s; s = s.child) out.unshift(s)
  for (let s = to; ;) { const next = ups(s).sort((a, b) => deep(b) - deep(a) || countUp(b) - countUp(a))[0]; if (!next) return out; out.push(next); s = next }
}

export function phoneLayout(kin: Kin, room: { width: number; top: number; bottom: number; text?: number }, id?: string | null): PhoneScene {
  // At larger type the two columns can pan sideways. Keep the pictures at their usual size.
  const p = look.phone, text = room.text ?? 1, W = Math.min(room.width, p.widest) * text, width = Math.max(room.width, W), x0 = (width - W) / 2, walk = walkThrough(kin, id), nodes: Node[] = [], links: Link[] = [], over: Over[] = [], rests: number[] = []
  const col = (n: number) => x0 + W * n, small = room.width < 375 ? 19 : 20
  /** Close family goes by first names, since there's only one of each. Farther back everybody has a whole one. */
  const person = (who: Person, slot: Slot | null, x: number, y: number, r: number, close: boolean, out: string | null): Node => {
    const f = faceSize(who, r), name = close ? firstName(who) || kin.name(who) : kin.name(who), known = who.name.known || who === kin.you.person, font = known ? 'name' : 'plain', full = text * (known ? (slot === kin.you || (close && who.back === null && y > -40) ? 23 : small) : look.relation + 1), most = W * 0.425
    const lines = wide(name, full, font) <= most ? [name] : known ? twoLines(name) : twoHalves(name), size = Math.max(15 * text, Math.min(full, (full * most) / Math.max(...lines.map((l) => wide(l, full, font))))), long = close || !(who.born || who.died) ? undefined : lifespan(who), cutAt = long && wide(long, look.relation * text, 'plain') > most ? long.indexOf(' to ') : -1, years = cutAt > 0 ? `${long!.slice(0, cutAt)}\n${long!.slice(cutAt + 1)}` : long, subs = years?.split('\n') ?? []
    const label: Label = { lines, face: font, size, at: 'under', w: Math.max(...lines.map((l) => wide(l, size, font)), ...subs.map((t) => wide(t, look.relation * text, 'plain'))), h: lines.length * size * look.lead + subs.length * look.relationLead * text, sub: years }
    const n: Node = { key: slot?.key ?? who.id, id: who.id, kind: f ? 'face' : 'name', x, y, r: f || p.dot, slot, branch: slot?.branch ?? null, label, from: 1, out }
    nodes.push(n); return n
  }
  /** Bare branches as wide as a thumb. They're the real shape of who's up there, made to fit. */
  const branches = (n: Node) => {
    const s = n.slot!; if (!ups(s).length) return 0
    const levels = Math.min(4, deep(s)), high = p.twig * (0.55 + levels * 0.15), foot = n.y - n.r - (n.kind === 'face' ? look.off : 3), list: { s: Slot; lv: number; x: number }[] = []
    const lay = (q: Slot, lv: number, lo: number, hi: number) => { const k = ups(q); if (lv > levels) return; k.forEach((c, i) => { const a = lo + ((hi - lo) * i) / k.length, b = lo + ((hi - lo) * (i + 1)) / k.length, x = (a + b) / 2; list.push({ s: c, lv, x }); lay(c, lv + 1, a, b) }) }
    const half = Math.min(p.twigWide / 2, 8 + countUp(s) * 1.5, n.x - 12, width - n.x - 12); lay(s, 1, n.x - half, n.x + half)
    for (const l of list) { const t = l.lv / levels; nodes.push({ key: l.s.key, id: l.s.person.id, kind: 'twig', x: l.x, y: foot - high * t ** 0.8, r: 0, slot: l.s, branch: l.s.branch, label: null, from: 1, out: l.s.child!.key }); links.push({ key: `${l.s.child!.key}^${l.s.key}`, is: 'twig', kid: l.s.child!.key, parent: l.s.key, many: 1 + countUp(l.s), back: 0, root: s.key }) }
    over.push({ root: s.key, id: s.person.id, many: countUp(s), x0: n.x - Math.max(24, half + 6), x1: n.x + Math.max(24, half + 6), y0: foot - Math.max(44, high + 6), y1: foot })
    return high
  }
  const family = (ps: Node[], kids: Node[], line: Node | null, under = 8) => { if (ps.length) links.push({ key: `${ps.map((q) => q.key).join('+')}>${kids[0].key}`, is: 'family', parents: ps.map((q) => q.key), kids: kids.map((k) => k.key), line: line?.key ?? null, back: 0, under, thin: ps.flatMap((q) => (q.slot && !walk.includes(q.slot) ? [q.key] : [])) }) }

  // ---- the close family. Heights go up from Conor, and get turned into places on the page at the end
  const you = kin.you, dad = you.left, mum = you.right, R = p.faces, gap = (p.close + (text - 1) * 46) * (room.width < 375 ? 0.97 : 1)
  // This row draws a single bar linking every child to every parent above.
  // Other siblings stay on the person's page, where each has their own links.
  const together = (s: Slot) => sideSiblings(kin, s).filter(b => ups(s).every(q => kin.parents(b).includes(q.person)))
  const brood = together(you).slice(0, 2), few = [you.person, ...brood].sort((a, b) => (a.born?.year ?? 0) - (b.born?.year ?? 0)), spots = few.length === 1 ? [0.55] : few.length === 2 ? [0.4, 0.755] : [0.2, 0.5, 0.8]
  const row0 = few.map((q, i) => person(q, q === you.person ? you : null, col(spots[i]), 0, R[0], true, you.key))
  const me = nodes.find((n) => n.key === you.key)!
  const nd = dad && person(dad.person, dad, col(0.385), -gap, R[1], true, you.key), nm = mum && person(mum.person, mum, col(0.77), -gap, R[1], true, you.key)
  family([nd, nm].filter((n) => !!n), row0, me)
  const grand: Node[] = []
  if (dad && nd) { const l = dad.left && person(dad.left.person, dad.left, col(0.115 + (dad.right ? 0 : 0.27)), -gap * 2, R[2], true, dad.key), r = dad.right && person(dad.right.person, dad.right, col(0.385), -gap * 2, R[2], true, dad.key), aunt = together(dad).find(q => !few.includes(q)), na = aunt && l && r ? person(aunt, null, col(0.115), -gap, R[3], true, dad.key) : null, ps = [l, r].filter((n) => !!n); grand.push(...ps); family(ps, na ? [na, nd] : [nd], nd) }
  if (mum && nm) { const two = mum.left && mum.right, l = mum.left && person(mum.left.person, mum.left, col(two ? 0.64 : 0.77), -gap * 2, R[two ? 3 : 2], true, mum.key), r = mum.right && person(mum.right.person, mum.right, col(two ? 0.89 : 0.77), -gap * 2, R[two ? 3 : 2], true, mum.key), ps = [l, r].filter((n) => !!n); grand.push(...ps); family(ps, [nm], nm) }
  const tops = new Map<Node, number>(), grown = (n: Node) => { const h = walk.includes(n.slot!) ? 0 : branches(n); tops.set(n, h); return h }
  const above = Math.max(0, ...grand.map(grown))
  rests.push(-gap * 2 - R[2] - above - 14)

  // ---- one couple to a row, up the line
  let child = grand.find((n) => walk.includes(n.slot!)) ?? null, under: Node[] = grand
  while (child) {
    const s: Slot = child.slot!, both = ups(s); if (!both.length) break
    const made = both.map((q) => person(q.person, q, both.length === 1 ? child!.x : col(q === s.left ? p.left : p.right), 0, R[1], false, s.key)), me: Node = child, mid = made.reduce((a, n) => a + n.x, 0) / made.length
    // The line down goes over somebody else's branches only when it has to. A name keeps clear of whatever is right under it
    const across = under.filter((n) => n !== me && tops.get(n) && n.x + p.twigWide / 2 + 8 > Math.min(mid, me.x) && n.x - p.twigWide / 2 - 8 < Math.max(mid, me.x)), over = Math.max(0, ...across.map((n) => tops.get(n)! + 12))
    const y = Math.min(...made.map((n) => Math.min(...under.filter((u) => u === me || Math.abs(u.x - n.x) < W * 0.3).map((u) => u.y - u.r - (u === me ? Math.max(p.between, over + 16) : tops.get(u)! + 18))) - n.r - look.underFace - n.label!.h))
    for (const n of made) n.y = y
    family(made, [me], me, over || (under === grand ? 18 : 8))
    const high = Math.max(...made.map(grown)); rests.push(y - Math.max(...made.map((n) => n.r)) - high - 16)
    under = made; child = made.find((n) => walk.includes(n.slot!)) ?? null
  }
  const top = Math.min(...nodes.map((n) => n.y - n.r)), below = Math.max(...row0.map((n) => n.y + n.r + look.underFace + n.label!.h)), lift = room.top - top + 24, height = below + lift + room.bottom
  for (const n of nodes) n.y += lift
  for (const o of over) { o.y0 += lift; o.y1 += lift }
  return { mode: 'tree', focus: you.key, nodes, links, over, width, height, fits: true, zoom: 1, rests: rests.map((r) => r + lift), walk, you: me.y }
}

/** Everybody whose row would be cut by the fade at the top, before anybody scrolls: `top` is the highest a picture or a dot may start. They wait, with their branches. */
export function cutRows(s: PhoneScene, top: number): Set<string> {
  const row = (n: Node) => Math.round(n.y), named = s.nodes.filter((n) => n.label), cut = new Set(named.filter((n) => n.y - n.r < top).map(row)); cut.delete(Math.round(s.you))
  const out = new Set(named.filter((n) => cut.has(row(n))).map((n) => n.key)); for (const l of s.links) if (l.is === 'twig' && out.has(l.root)) out.add(l.parent)
  return out
}

/** How a phone's page stands: how far down it is and can go, how high the screen is, what the name and the row of views take of it, and how far under the top a row rests. */
export interface Standing { top: number; floor: number; high: number; head: number; row: number; rest: number }
/** How far down the page goes so somebody can be seen, clear of everything at the top and the bottom. Null when they're in sight already, or aren't drawn. It's a place where the page comes to rest, when one of those shows them, so it doesn't move again by itself. */
export function bringTo(s: PhoneScene, id: string, { top, floor, high, head, row, rest }: Standing): number | null {
  const c = look.covers, away = (t: number) => s.you - t > high - 40 // the way back is up, with the wall behind it
  const cut = cutRows(s, floor + head + look.waits.clear) // at the foot, a row under the fade is still waiting to come in
  const boxes = s.nodes.filter((n) => n.id === id && n.label).map((n) => ({ ...pressBox(n, 0), waits: cut.has(n.key) })); if (!boxes.length) return null
  const seen = (b: Box & { waits: boolean }, t: number, more: number, wall: number) => !(b.waits && floor - t < look.waits.over) && b.y0 - t >= head + more && b.y1 - t <= high - row - (away(t) ? wall : 0)
  if (boxes.some((b) => seen(b, top, 0, c.wall))) return null
  const b = boxes[0], mid = Math.min(floor, Math.max(0, (b.y0 + b.y1 - (head + c.head) - (high - row - c.foot)) / 2)), near = (a: number, z: number) => Math.abs(a - mid) - Math.abs(z - mid)
  return [...s.rests.map((y) => Math.round(Math.min(floor, Math.max(0, y - rest)))), floor].filter((t) => seen(b, t, c.head, c.foot)).sort(near)[0] ?? Math.round(mid)
}
