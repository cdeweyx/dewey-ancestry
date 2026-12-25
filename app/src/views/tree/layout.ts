// Where everybody stands in the tree. Around you it's rows of names, and above the last row it's the forest.
// Around anybody else it's the same drawing with them at the bottom, and one straight line from them down to you.
import type { Person } from '../../data/types.ts'
import { byBirth } from '../../data/family.ts'
import { between, countUp, grow, heights, markOf, span, STEM, tangles, ups, type Branch } from './forest.ts'
import type { Kin, Slot } from './kin.ts'
import { kinLine } from './kin.ts'
import { reach } from './lines.ts'
import { look, twoLines, wide } from './look.ts'
import type { Label, Link, Node, Scene } from './scene.ts'
import { settleRows, type Rule, type Wish } from './settle.ts'
import { nameForest } from './names.ts'

export interface Room { width: number; height: number; /** kept clear at the edges */ top: number; bottom: number; side: number }
export interface Ask { picked?: string | null; /** whose "5 more" has been pressed */ opened?: ReadonlySet<string> }

interface Cell { node: Node; half: number; /** the half on each side of the line, for a name with words after it */ row: number }
interface Home { parents: Cell[]; kids: Cell[]; row: number }

export const hasFace = (p: Person) => p.pictures.some((x) => x.face)
const measure = (lines: string[], size: number, face: 'name' | 'plain') => ({ w: Math.max(...lines.map((l) => wide(l, size, face))), h: lines.length * size * look.lead })

const joined = new WeakSet<Kin>()
/**
 * Somebody you come from twice is one dot with two lines into it, wherever the second line can get there without crossing another.
 * Turning a couple around on the way can make room for it. Where nothing does, they get a second dot. Worked out once, on one branch at a time.
 */
export function joinLines(kin: Kin, tries = 60) {
  if (joined.has(kin)) return
  joined.add(kin)
  const up = (s: Slot | null) => { const l: Slot[] = []; for (; s; s = s.child) l.push(s); return l }
  const turn = (s: Slot) => { [s.left, s.right] = [s.right, s.left] }
  const twice = new Map<Slot, Slot[]>()
  for (const s of kin.slots) if (s.again && !s.child!.again && s.back > look.namedRows + 1) twice.set(s.child!, [...(twice.get(s.child!) ?? []), s])
  const hs = new Map<Slot, ReturnType<typeof heights>>()
  for (const [kid, slots] of [...twice].sort((a, b) => a[0].back - b[0].back)) {
    const a = up(kin.slot(slots[0].person!.id)!.child), b = up(kid), meet = a.find((s) => b.includes(s))!, root = b.find((s) => s.back === look.namedRows)!
    if (meet.back < look.namedRows) continue
    if (!hs.has(root)) hs.set(root, heights([root], 220))
    const crossings = () => { const { y } = hs.get(root)!, br = grow(root, y, 220, 8); return tangles(br) }
    for (const s of slots) s.own = false
    let now = crossings()
    const way = [...a.slice(0, a.indexOf(meet) + 1), ...b.slice(0, b.indexOf(meet))].filter((s) => s.left && s.right && s.back >= look.namedRows), turned: Slot[] = []
    for (const s of way) { if (!now || tries-- <= 0) break; turn(s); const v = crossings(); if (v < now) { now = v; turned.push(s) } else turn(s) }
    if (now) { for (const s of slots) s.own = true; for (const s of turned) turn(s); hs.delete(root) }
  }
}

export function treeLayout(kin: Kin, room: Room, ask: Ask = {}): Scene {
  joinLines(kin)
  const hang = ask.picked ? kin.hangs(ask.picked) : null
  const focus = hang?.slot ?? kin.you, chain = hang?.chain ?? [], home = focus === kin.you
  const W = room.width, H = room.height - room.top - room.bottom, left = room.side, right = W - room.side
  const opened = ask.opened ?? new Set<string>()

  // ---- how many rows get names: up to four above whoever's in the middle, as long as they fit side by side
  const rowsUp: Slot[][] = [[focus]]
  while (rowsUp.length <= look.namedRows) {
    const next = rowsUp.at(-1)!.flatMap((s) => [s.left, s.right].filter((x): x is Slot => !!x && (!!x.person || x.back <= 2)))
    if (!next.length || next.length * 92 > right - left) break
    rowsUp.push(next)
  }
  // ---- how tall everything is. The faces give way first, so the names never have to
  const steps: Slot[] = []; for (let s = focus.child; s; s = s.child) steps.push(s)
  const nameAt = (row: number) => look.names[Math.max(0, Math.min(row, look.names.length - 1))]
  let q = 1, rowY: number[] = [], step = look.step[1] as number, forestH = 0
  const deepest = (s: Slot): number => Math.max(0, ...ups(s).map((p) => 1 + deepest(p)))
  const above = () => Math.max(0, ...rowsUp.at(-1)!.filter((s) => s.person && !s.again).map(deepest))
  const big = (row: number) => Math.max(look.dot, ...(home ? [look.faces[row] * q] : row === 0 ? [40 * q] : rowsUp[row]?.some((s) => s.person && hasFace(s.person)) ? [30 * q] : []))
  const tall = (row: number, lines = 2) => look.underDot + lines * nameAt(home ? row : row + 1) * look.lead
  const measureRows = () => {
    const foot = home ? big(0) + tall(0, 1) : tall(0) + big(0) + steps.length * step + 16
    rowY = [room.height - room.bottom - foot]
    for (let r = 1; r < rowsUp.length; r++) rowY.push(rowY[r - 1] - big(r - 1) - look.under - look.over - tall(r) - big(r))
    forestH = rowY.at(-1)! - big(rowsUp.length - 1) - look.neck - room.top
  }
  const wants = () => { const n = above(); return n ? Math.max(Math.min(n, 4) * 14, Math.min(H * (home ? 0.27 : 0.2), n * 26)) : -look.neck }
  for (;;) {
    q = 1; step = look.step[1]
    for (measureRows(); forestH < wants() && (q > 0.7 || step > look.step[0]); measureRows()) { if (step > look.step[0]) step -= 1; if (q > 0.7) q -= 0.02 }
    if (forestH >= wants() * 0.7 || rowsUp.length < 2) break
    rowsUp.pop()
  }
  // What's left over goes back to the way down, and then the whole drawing sits in the middle of the room
  if (!above() && forestH > -look.neck) { const spare = (forestH + look.neck) / 2; rowY = rowY.map((y) => y - spare) }

  // ---- the people in those rows
  const nodes: Node[] = [], links: Link[] = [], rows: Cell[][] = rowsUp.map(() => []), homes: Home[] = []
  const cell = (row: number, p: Person | null, slot: Slot | null, more?: { key: string; lines: string[]; out: string }): Cell => {
    const size = home ? nameAt(row) : row === 0 ? 20 : nameAt(row + 1), mine = slot === focus || slot === kin.you || !!slot
    const face = !!p && hasFace(p), kind = more ? 'more' : !p ? 'word' : face ? 'face' : 'dot'
    const r = face ? (row < 0 ? 26 * q : home ? look.faces[Math.max(0, row)] * q : row === 0 ? 40 * q : 30 * q) * (mine || row === 0 && home ? 1 : look.kinFace) : kind === 'dot' ? look.dot : 0
    const lines = more ? more.lines : p ? twoLines(kin.name(p)) : [slot!.word]
    const plain = !!more || !p || !p.name.known && p.id !== 'you', s = mine ? size : Math.min(size, 17), m = measure(lines, plain ? 15 : s, plain ? 'plain' : 'name')
    const label: Label = { lines, face: plain ? 'plain' : 'name', size: plain ? 15 : s, at: kind === 'word' || kind === 'more' ? 'on' : 'under', ...m }
    const node: Node = { key: more?.key ?? slot?.key ?? p!.id, id: p?.id ?? null, kind, x: 0, y: rowY[Math.max(0, row)], r, forest: false, slot, branch: slot?.branch ?? null, label, from: 0, out: more?.out ?? null }
    if (more) node.id = null
    nodes.push(node)
    return { node, half: Math.max(r, m.w / 2), row }
  }
  const low: Cell[][] = [] // rows under the first one: nieces, cousins, and theirs
  const rowOf = (r: number) => (r >= 0 ? rows[r] : (low[-r - 1] ??= []))
  const inChain = (p: Person) => chain.includes(p)
  /** Somebody off the line, whoever they were with, and their children, if there's a reason to show them. */
  const household = (p: Person, row: number, side: 'left' | 'right', open: boolean): { cells: Cell[]; me: Cell } => {
    const me = cell(row, p, null), cells = [me]
    if (!open) return { cells, me }
    const mates = kin.partners(p).filter((x) => !kin.slot(x.id)), byMate = new Map<Person, Cell>()
    mates.forEach((m, i) => { const c = cell(row, m, null); byMate.set(m, c); if ((side === 'left') === (i % 2 === 0)) cells.unshift(c); else cells.push(c) })
    pending.push(() => {
      for (const u of kin.unions(p)) {
        const o = u.parents[1] ? byMate.get(u.parents[1]) : undefined
        const kids = u.kids.flatMap((k) => { const h = household(k, row - 1, side, inChain(k)); rowOf(row - 1).push(...h.cells); return h.me })
        homes.push({ parents: o ? (cells.indexOf(o) < cells.indexOf(me) ? [o, me] : [me, o]) : [me], kids, row })
      }
      for (const [m, c] of byMate) if (!kin.unions(p).some((u) => u.parents.includes(m))) links.push({ key: `${p.id}=${m.id}`, is: 'pair', parents: [c.node.key, me.node.key] })
    })
    return { cells, me }
  }
  let pending: (() => void)[] = []

  // from the top row down, so each row is in the order its parents are
  const cellOf = new Map<Slot, Cell>()
  for (let row = rowsUp.length - 1; row >= 0; row--) {
    const now = pending; pending = []
    const line = new Map<Slot, Cell[]>()
    for (const s of rowsUp[row]) {
      const me = cell(row, s.person, s); cellOf.set(s, me)
      const block = [me]; line.set(s, block)
      if (!s.person || s.again) continue
      const atLeft = !home || !s.child || s === s.child.left
      const mate = s.child ? [s.child.left, s.child.right].find((x) => x && x !== s)?.person : null
      const showKin = home ? row <= 2 : row === 0
      if (!showKin) continue
      // brothers and sisters: the ones both parents had, then the ones only one of them had, farther out
      const all = kin.siblings(s.person), dad = s.left?.person, mum = s.right?.person
      const full = all.filter((b) => !dad || !mum || (kin.parents(b).includes(dad) && kin.parents(b).includes(mum)))
      const viaL = all.filter((b) => !full.includes(b) && dad && kin.parents(b).includes(dad)), viaR = all.filter((b) => !full.includes(b) && !viaL.includes(b))
      const ordered = atLeft ? [...viaL, ...viaR, ...full] : [...full, ...viaR, ...viaL]
      const shut = ordered.length > look.brothers + 1 && !opened.has(s.key)
      const some = shut ? ordered.filter((b, i) => inChain(b) || (atLeft ? i >= ordered.length - look.brothers : i < look.brothers)) : ordered
      const open = (b: Person) => inChain(b) || (home && row <= 1)
      const groups = some.map((b) => ({ b, h: household(b, row, atLeft ? 'left' : 'right', open(b)) }))
      const beside = kin.partners(s.person).filter((x) => x !== mate && !kin.slot(x.id)).map((x) => cell(row, x, null))
      const extra = shut ? [cell(row, null, null, { key: `more:${s.key}`, lines: [`${ordered.length - some.length} more`], out: s.key })] : []
      const cells = groups.flatMap((g) => g.h.cells)
      if (s === kin.you) {
        const order = byBirth([s.person, ...some]), by = new Map<Person, Cell[]>([[s.person, [me]], ...groups.map((g): [Person, Cell[]] => [g.b, g.h.cells])])
        block.splice(0, 1, ...extra, ...order.flatMap((p) => by.get(p)!))
      } else block.splice(0, 1, ...(atLeft ? [...extra, ...cells, ...beside, me] : [me, ...beside, ...cells, ...extra]))
      const coMate = !home && mate ? cell(row, mate, null) : null // whoever they had the next one down with
      if (coMate) { coMate.node.key = `with:${mate!.id}`; block.push(coMate); links.push({ key: `${s.key}=with`, is: 'pair', parents: [me.node.key, coMate.node.key] }) }
      for (const b of beside) links.push({ key: `${s.key}=${b.node.key}`, is: 'pair', parents: atLeft ? [b.node.key, me.node.key] : [me.node.key, b.node.key] })
      const pl = s.left && cellOf.get(s.left), pr = s.right && cellOf.get(s.right)
      const kidsOf = (l: Person[]) => groups.filter((g) => l.includes(g.b)).map((g) => g.h.me)
      const sort = (l: Cell[]) => [...l].sort((a, b) => block.indexOf(a) - block.indexOf(b))
      const ps = [pl, pr].filter((x): x is Cell => !!x)
      if (ps.length) homes.push({ parents: ps, kids: sort([...kidsOf(full), ...extra, me]), row: row + 1 })
      const alone = (l: Person[], p: Cell | null | undefined) => { if (l.length && p) homes.push({ parents: [p], kids: sort(kidsOf(l)), row: row + 1 }) }
      alone(viaL, pl); alone(viaR, pr)
    }
    // whoever hangs from this row's aunts and uncles goes in with the line, in the order of the row above
    const mark = rows[row].length; for (const g of now) g()
    const nieces = rows[row].splice(mark)
    const aboveRow = rows[row + 1] ?? [], kidOf = (c: Cell) => homes.find((h) => h.kids.includes(c))
    const place = (h: Home | undefined) => (h ? h.parents.reduce((a, p) => a + aboveRow.indexOf(p), 0) / h.parents.length : -1)
    const blocks = [...line].map(([s, cells]) => ({ cells, at: (() => { const p = [s.left, s.right].flatMap((x) => (x && cellOf.get(x)) ? [aboveRow.indexOf(cellOf.get(x)!)] : []); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : null })() }))
    let lastAt = -1; for (const b of blocks) { b.at ??= lastAt + 0.01; lastAt = b.at }
    const groups = new Map<Home, Cell[]>(); let open: Home | undefined
    for (const c of nieces) { const h = kidOf(c) ?? kidOf(nieces[nieces.indexOf(c) + 1]) ?? open; if (h) { open = h; groups.set(h, [...(groups.get(h) ?? []), c]) } }
    rows[row] = [...blocks.map((b) => ({ cells: b.cells, at: b.at! })), ...[...groups].map(([h, cells]) => ({ cells, at: place(h) }))].sort((a, b) => a.at - b.at).flatMap((b) => b.cells)
    // parents in the line whose only child here is the line itself
    for (const s of rowsUp[row]) if (!homes.some((h) => h.kids.includes(cellOf.get(s)!))) { const ps = [s.left, s.right].flatMap((x) => (x && cellOf.get(x)) || []); if (ps.length) homes.push({ parents: ps, kids: [cellOf.get(s)!], row: row + 1 }) }
  }
  while (pending.length) { const now = pending; pending = []; for (const g of now) g() }
  // the rows under the first
  let y = rowY[0]
  low.forEach((cells, i) => { y += (i ? 8 : big(0)) + tall(0) + look.over + look.under + 10; for (const c of cells) c.node.y = y })

  // ---- side by side: rules nobody breaks, then the shape we'd like
  const grid = [...low.slice().reverse(), ...rows], cells = grid.flat(), at = new Map(cells.map((c, i) => [c, i]))
  const rules: Rule[] = [], wishes: Wish[] = []
  const paired = new Set(links.flatMap((l) => (l.is === 'pair' ? [l.parents.join(), [...l.parents].reverse().join()] : [])))
  for (const h of homes) if (h.parents.length === 2) paired.add(h.parents.map((p) => p.node.key).join())
  for (const row of grid) row.forEach((c, i) => { if (!i) return; const b = row[i - 1]; const tie = paired.has(`${b.node.key},${c.node.key}`)
    const dots = tie ? Math.max(b.half + c.half + look.apart, b.node.r + c.node.r + look.bar + (b.node.kind === 'word' ? b.half : 0) + (c.node.kind === 'word' ? c.half : 0)) : b.half + c.half + look.apart
    rules.push({ a: [[at.get(c)!, 1], [at.get(b)!, -1]], least: dots })
    if (!row.some((x) => x.node.slot) || !b.node.slot || !c.node.slot) wishes.push({ a: [[at.get(c)!, 1], [at.get(b)!, -1]], is: dots + (tie ? 10 : 4), pull: 0.12 }) })
  const drop = (h: Home): [number, number][] => h.parents.map((p) => [at.get(p)!, 1 / h.parents.length])
  /** the middle of the space between two names isn't quite the middle between two people */
  const off = (h: Home) => { if (h.parents.length < 2) return 0; const [a, b] = [...h.parents].sort((p, q) => at.get(p)! - at.get(q)!); return (reach(a.node, a.node.r) - reach(b.node, b.node.r)) / 2 }
  const ks = (h: Home) => [...h.kids].sort((a, b) => cells.indexOf(a) - cells.indexOf(b))
  const less = (a: [number, number][], b: [number, number][], least: number) => rules.push({ a: [...b, ...a.map(([i, k]): [number, number] => [i, -k])], least })
  for (const row of new Set(homes.map((h) => h.row))) {
    // Two families' lines in the same gap never touch
    const here = homes.filter((h) => h.row === row).sort((a, b) => { const r = rowOf(row), m = (h: Home) => h.parents.reduce((s, p) => s + r.indexOf(p), 0) / h.parents.length; return m(a) - m(b) || at.get(a.kids[0])! - at.get(b.kids[0])! })
    here.forEach((h, i) => { const g = here[i - 1]; if (!g) return; const a = ks(g).at(-1)!, b = ks(h)[0], room = look.corner * 2 + 4
      if (at.get(a)! < at.get(b)!) { less(drop(g), [[at.get(b)!, 1]], room + off(g)); less([[at.get(a)!, 1]], drop(h), room - off(h)); less(drop(g), drop(h), room + off(g) - off(h)) } })
  }
  for (const h of homes) { const k = ks(h), line = h.kids.find((c) => c.node.slot), a = drop(h)
    if (k.length === 1) { rules.push({ a: [...a, [at.get(k[0])!, -1]], least: -off(h) }, { a: [...a.map(([i, v]): [number, number] => [i, -v]), [at.get(k[0])!, 1]], least: off(h) }); continue } // an only child stands right under them
    wishes.push({ a: [...a, [at.get(k[0])!, -0.5], [at.get(k.at(-1)!)!, -0.5]], is: -off(h), pull: 0.6 })
    if (line && !home) wishes.push({ a: [...a, [at.get(line)!, -1]], is: -off(h), pull: 0.4 }) }
  // The last names are evenly spaced: they're what the forest hangs on
  const top = rowsUp.flatMap((r, i) => r.filter((s) => i === rowsUp.length - 1 || ![s.left, s.right].some((x) => x && cellOf.get(x)))).sort((a, b) => orderOf(a) - orderOf(b)), n = top.length
  function orderOf(s: Slot) { let v = 0, w = 1; const up: Slot[] = []; for (let c: Slot | null = s; c && c !== focus; c = c.child) up.unshift(c); for (const c of up) { w /= 2; v += c.child!.right === c ? w : -w } return v }
  const each = Math.min((right - left) / n, home ? 200 : 168), mid = (left + right) / 2
  top.forEach((s, i) => wishes.push({ a: [[at.get(cellOf.get(s)!)!, 1]], is: mid + (i - (n - 1) / 2) * each, pull: 0.35 }))
  if (!home) wishes.push({ a: [[at.get(cellOf.get(focus)!)!, 1]], is: mid, pull: 0.2 })
  for (const c of cells) { rules.push({ a: [[at.get(c)!, 1]], least: left + c.half }); rules.push({ a: [[at.get(c)!, -1]], least: -(right - c.half) }) }
  const x0 = cells.map(() => mid); for (const row of grid) row.forEach((c, i) => { x0[at.get(c)!] = mid + (i - (row.length - 1) / 2) * 90 })
  // A brood too wide for the room runs past its edge, and everything else still holds.
  const tight = grid.some((row) => row.reduce((s, c) => s + c.half * 2 + look.apart, 0) > right - left)
  const x = settleRows(x0, tight ? rules.filter((r) => r.a.length > 1) : rules, wishes)
  cells.forEach((c, i) => { c.node.x = x[i] })

  for (const h of homes) links.push({ key: `${h.parents.map((p) => p.node.key).join('+')}>${ks(h)[0].node.key}`, is: 'family', parents: h.parents.map((p) => p.node.key), kids: ks(h).map((k) => k.node.key), bus: Math.max(...h.kids.map((k) => k.node.kind === 'more' ? 9 : k.node.r)) + look.under, foot: h.parents[0].node.r + tall(h.row) })
  for (const c of cells) if (c.node.slot?.child && cellOf.has(c.node.slot.child)) c.node.out = c.node.slot.child.key
  const kinOut = (c: Cell) => { c.node.out ??= homes.find((h) => h.kids.includes(c))?.parents[0].node.key ?? focus.key }
  cells.forEach(kinOut)

  // ---- the way down to you
  const fx = cellOf.get(focus)!.node.x
  let sy = rowY[0] + tall(0) + big(0) + 8 + step * 0.5
  if (!home) for (const s of steps) {
    const p = s.person!, face = hasFace(p), size = s.back === 0 ? 18 : look.stepName, name = kin.name(p), then = p.id === 'you' ? undefined : kinLine(kin.family, p)
    nodes.push({ key: s.key, id: p.id, kind: face ? 'face' : 'dot', x: fx, y: sy, r: face ? Math.min(step * 0.37, 16) : 4, forest: false, slot: s, branch: s.branch, from: 0, out: focus.key,
      label: { lines: [name], face: p.name.known || p.id === 'you' ? 'name' : 'plain', size, at: 'right', w: wide(name, size) + (then && then !== name ? 10 + wide(then, 15, 'plain') : 0), h: size * look.lead, then: then === name ? undefined : then, before: p.born ? String(p.born.year) : undefined } })
    sy += step
  }

  // ---- the forest
  const roots = rowsUp.flatMap((r, i) => (i === rowsUp.length - 1 ? r : [])).filter((s) => s.person && !s.again && ups(s).length)
  const ground = rowY[rowsUp.length - 1] - big(rowsUp.length - 1) - look.neck
  let years: Scene['years'] = [], zoom = 2
  if (roots.length) {
    const high = Math.max(30, ground - room.top), hs = heights(roots, high)
    const names = roots.map((s) => cellOf.get(s)!.node.x)
    const plant = (gap: number, held = true) => { const bs = roots.map((s) => grow(s, hs.y, high, gap)); const e = bs.map(span); return { bs, e, wide: settleBranches(bs, e, names, gap, left + 44, right, held) } }
    let lo = 2.5, hi = 26, best = plant(lo)
    const fits = (p: ReturnType<typeof plant>) => p.wide.over < 0.5
    if (!fits(best)) best = plant(lo, false) // more than the room holds: it runs past the edges, where a drag finds it
    else if (fits(plant(hi))) best = plant(hi); else for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, p = plant(m); if (fits(p)) { lo = m; best = p } else hi = m }
    best.bs.forEach((b, i) => {
      const bx = best.wide.x[i], root = b.root, kk = `${root.key}^`
      nodes.push({ key: kk, id: null, kind: 'knot', x: bx, y: ground, r: 0, forest: true, slot: null, branch: root.branch, label: null, from: 0, out: root.key })
      links.push({ key: `${root.key}|`, is: 'neck', kid: root.key, parent: kk, stem: big(rowsUp.length - 1) + 6, many: countUp(root) })
      for (const l of b.leaves) {
        const p = l.slot.person!, face = hasFace(p), name = kin.name(p), lines = twoLines(name), plain = !p.name.known, m = measure(lines, look.forestName, plain ? 'plain' : 'name')
        nodes.push({ key: l.slot.key, id: p.id, kind: face ? 'face' : 'dot', x: bx + l.x, y: ground - l.y, r: markOf(l.slot), forest: true, slot: l.slot, branch: l.slot.branch, from: 99, out: l.slot.child === root ? kk : l.slot.child!.key,
          label: { lines, face: plain ? 'plain' : 'name', size: look.forestName, at: l.slot === l.slot.child!.left && l.slot.child!.right ? 'left' : 'right', ...m } })
        const kid = l.slot.child!
        links.push({ key: `${kid.key}^${l.slot.key}`, is: 'curve', kid: kid === root ? kk : kid.key, parent: l.slot.key, stem: kid === root ? 0 : l.stem, many: l.many })
      }
    })
    const drawn = new Set(nodes.map((n) => n.key))
    for (const b of best.bs) for (const a of b.again) {
      const first = kin.slot(a.parent.person!.id)! 
      if (drawn.has(first.key) && nodes.find((n) => n.key === first.key)!.forest) links.push({ key: `${a.kid.key}~${first.key}`, is: 'again', kid: a.kid === b.root ? `${a.kid.key}^` : a.kid.key, parent: first.key, stem: a.kid === b.root ? 0 : STEM, many: 1 })
    }
    for (let v = Math.ceil(hs.first / 100) * 100; v <= hs.last - 20; v += 100) years.push({ year: v, y: ground - hs.at(v) })
  }
  const scene: Scene = { mode: 'tree', focus: focus.key, picked: ask.picked ?? null, nodes, links, width: W, height: room.height, zoom, years }
  scene.zoom = nameForest(scene)
  return scene
}

/** Every branch as near its own name as the others allow. */
function settleBranches(bs: Branch[], e: { lo: number; hi: number }[], names: number[], gap: number, left: number, right: number, held = true) {
  const rules: Rule[] = []
  bs.forEach((b, i) => { for (let j = i + 1; j < bs.length; j++) rules.push({ a: [[j, 1], [i, -1]], least: Math.max(gap, between(b, bs[j], gap * 1.6)) }) })
  const x = settleRows([...names], [...rules, ...(held ? bs : []).flatMap((_, i): Rule[] => [{ a: [[i, 1]], least: left - e[i].lo }, { a: [[i, -1]], least: -(right - e[i].hi) }])], names.map((n, i) => ({ a: [[i, 1]] as [number, number][], is: n, pull: 0.2 })), 200)
  let over = 0
  for (const r of rules) over = Math.max(over, r.least - r.a.reduce((s, [i, k]) => s + x[i] * k, 0))
  bs.forEach((_, i) => { over = Math.max(over, left - (x[i] + e[i].lo), x[i] + e[i].hi - right) })
  return { x, over }
}
