// Where everybody stands in the tree. Around Conor it's rows of names, and above the last row it's the forest.
// Around anybody else it's the same drawing with them at the bottom, and one straight line from them down to Conor.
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
export interface Ask { /** whose branch is open */ focus?: string | null; picked?: string | null; /** whose "5 more" has been pressed */ opened?: ReadonlySet<string> }

interface Cell { node: Node; half: number }
interface Home { parents: Cell[]; kids: Cell[]; row: number }

const faceFile = (p: Person) => p.pictures.find((x) => x.face)
export const hasFace = (p: Person) => !!faceFile(p)
/** How big somebody's picture may be: never past half its own pixels, so a small one gets a smaller circle. Too small to see is no picture. */
export const faceSize = (p: Person, r: number) => { const f = faceFile(p); if (!f) return 0; const most = Math.min(Math.max(...f.face!.map((x) => x.w)) / 4, (f.max ?? 9999) / 2); return most < 12 ? 0 : Math.min(r, most) }
/** What a picture that isn't certain says about itself. */
const unsure = (p: Person) => { const l = faceFile(p)?.label; return l === 'Probably' || l === 'Family story' ? l : undefined }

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
    const a = up(kin.slot(slots[0].person.id)!.child), b = up(kid), meet = a.find((s) => b.includes(s))!, root = b.find((s) => s.back === look.namedRows)!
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

/**
 * The drawing for whoever's picked. If they're already there by name, the drawing stays as it is and only makes room.
 * If they're a dot in the forest, their own branch opens around them.
 */
export function treeFor(kin: Kin, room: Room, ask: Ask): Scene {
  const base = treeLayout(kin, room, ask)
  if (!ask.picked || (base.fits && base.nodes.some((n) => n.id === ask.picked && !n.forest))) return base
  const slot = kin.hangs(ask.picked)?.slot
  return !slot || slot === kin.you ? base : treeLayout(kin, room, { ...ask, focus: slot.person.id })
}

export function treeLayout(kin: Kin, room: Room, ask: Ask = {}, named = Infinity): Scene {
  joinLines(kin)
  const hang = ask.picked ? kin.hangs(ask.picked) : null, chain = hang?.chain ?? []
  const focus = kin.slot(ask.focus) ?? kin.you, home = focus === kin.you
  const W = room.width, H = room.height - room.top - room.bottom, left = room.side, right = W - room.side
  const opened = ask.opened ?? new Set<string>()

  // ---- how many rows get names: up to four above whoever's in the middle, as long as they fit side by side
  const wordy = (s: Slot) => Math.max(...twoLines(kin.name(s.person)).map((l) => wide(l, look.tight))) + look.apart
  const rowsUp: Slot[][] = [[focus]]
  while (rowsUp.length <= Math.min(named, home ? look.namedRows : Infinity)) {
    const next = rowsUp.at(-1)!.flatMap((s) => [s.left, s.right].filter((x): x is Slot => !!x))
    if (!next.length || next.length > look.most || next.reduce((n, s) => n + wordy(s), 0) > right - left) break
    rowsUp.push(next)
  }
  // ---- how tall everything is. The faces give way first, so the names never have to
  const steps: Slot[] = []; for (let s = focus.child; s; s = s.child) steps.push(s)
  const deepest = (s: Slot): number => Math.max(0, ...ups(s).map((p) => 1 + deepest(p)))
  const above = () => Math.max(0, ...rowsUp.at(-1)!.filter((s) => !s.again).map(deepest))
  const tier = (row: number) => Math.max(0, Math.min(look.names.length - 1, home || row === 0 ? row : row + 1))
  const besideFocus = home ? [] : [...kin.siblings(focus.person), ...kin.partners(focus.person)]
  // The last row at home is there to name the forest, so it's names alone
  const pictured = (row: number) => !home || row < look.namedRows
  const faceIn = (row: number) => pictured(row) && !!rowsUp[row]?.some((s) => hasFace(s.person)) || (home && row <= 1) || (row === 0 && besideFocus.some(hasFace))
  let q = 1, rowY: number[] = [], step = look.step[1] as number, forestH = 0
  const big = (row: number) => look.faces[home ? tier(row) : row === 0 ? 1 : 3] * q
  /** Names in a row take one line with the relation under it, or two lines when it's crowded. */
  const said = (row: number) => home && row <= 2 && !tight && !brief
  const tight = right - left < 1040, single = (row: number) => home && row <= 2 && !tight
  let brief = tight
  const over = (row: number) => (faceIn(row) ? big(row) + look.off : look.names[tier(row)] / 2 + look.off)
  const below = (row: number) => { const s = look.names[tier(row)], text = (single(row) ? s * look.lead : row === 0 && home && tight ? 2 * s * look.lead : 2 * s * look.lead) + (said(row) || (pictured(row) && rowsUp[row].some((x) => unsure(x.person))) ? look.relationLead : 0); return faceIn(row) ? big(row) + look.underFace + text : text - s / 2 }
  const measureRows = () => {
    rowY = [room.height - room.bottom - below(0) - (steps.length ? steps.length * step + 12 : 0)]
    for (let r = 1; r < rowsUp.length; r++) rowY.push(rowY[r - 1] - over(r - 1) - look.under - look.over - below(r))
    forestH = rowY.at(-1)! - over(rowsUp.length - 1) - look.neck - room.top
  }
  const wants = () => { const n = above(); return n ? Math.max(Math.min(n, 4) * 14, Math.min(H * (home ? 0.24 : 0.16), n * 26)) : -look.neck }
  // The faces shrink first, then the words under the names go, then the last row of names. The great-grandparents always keep theirs.
  for (;;) {
    q = 1; step = look.step[1]
    for (measureRows(); forestH < wants() && (q > look.least || step > look.step[0]); measureRows()) { if (step > 32) step -= 1; else if (q > look.least) q -= 0.02; else step -= 1 }
    if (forestH >= wants() * 0.6) break
    if (!brief) { brief = true; continue }
    if (rowsUp.length <= (home ? 4 : 2)) break
    rowsUp.pop(); brief = tight
  }
  // What's left over is shared, so a small branch sits in the middle of the room
  if (!above() && forestH > -look.neck) { const spare = (forestH + look.neck) / 2; rowY = rowY.map((y) => y - spare) }

  // ---- the people in those rows
  const nodes: Node[] = [], links: Link[] = [], rows: Cell[][] = rowsUp.map(() => []), homes: Home[] = []
  const cell = (row: number, p: Person | null, slot: Slot | null, more?: { key: string; lines: string[]; out: string }): Cell => {
    const r = p && pictured(row) ? faceSize(p, (slot || (row === 0 && home) ? 1 : look.kinFace) * (row < 0 ? look.faces[2] * q : big(row))) : 0
    const face = r > 0, kind = more ? 'more' : face ? 'face' : 'name', known = !!p && (p.name.known || p.id === 'you')
    const near = slot || (row === 0 && home && kin.siblings(kin.you.person).includes(p!)), size = more ? look.relation + 2 : known ? (near && !(tight && row <= 2 && row !== 0) ? look.names[tier(row)] : Math.min(look.names[tier(row)], near ? 21 : look.tight)) : look.relation + 2
    const whole = single(row) && slot && row > 0, relation = whole && said(row) && known ? kinLine(kin.family, p!) : undefined
    const lines = more ? more.lines : whole || !known ? [kin.name(p!)] : row === 0 && single(0) && kin.siblings(kin.you.person).includes(p!) ? [kin.name(p!)] : twoLines(kin.name(p!)), font = known ? 'name' : 'plain'
    const sub = relation ?? (lines.length === 1 && row === 0 && home && p && p.id !== 'you' && known && said(0) && kin.siblings(kin.you.person).includes(p) ? kinLine(kin.family, p) : undefined) ?? (face ? unsure(p!) : undefined)
    const w = Math.max(...lines.map((l) => wide(l, size, font)), sub ? wide(sub, look.relation, 'plain') : 0), h = lines.length * size * look.lead + (sub ? look.relationLead : 0)
    const label: Label = { lines, face: font, size, at: face ? 'under' : 'row', w, h, sub }
    const node: Node = { key: more?.key ?? slot?.key ?? p!.id, id: p?.id ?? null, kind, x: 0, y: rowY[Math.max(0, row)], r, forest: false, slot, branch: slot?.branch ?? null, label, from: 0, out: more?.out ?? null }
    nodes.push(node)
    return { node, half: Math.max(r, w / 2) }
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
      if (s.again) continue
      const atLeft = (!home && row === 0) || !s.child || s === s.child.left
      const mate = s.child ? [s.child.left, s.child.right].find((x) => x && x !== s)?.person : null
      const showKin = s === hang?.slot || (home ? row <= 2 : row === 0)
      if (!showKin) continue
      // brothers and sisters: the ones both parents had, then the ones only one of them had, farther out
      const all = kin.siblings(s.person), dad = s.left?.person, mum = s.right?.person
      const full = all.filter((b) => !dad || !mum || (kin.parents(b).includes(dad) && kin.parents(b).includes(mum)))
      const viaL = all.filter((b) => !full.includes(b) && dad && kin.parents(b).includes(dad)), viaR = all.filter((b) => !full.includes(b) && !viaL.includes(b))
      const ordered = atLeft ? [...viaL, ...viaR, ...full] : [...full, ...viaR, ...viaL]
      const shut = ordered.length > look.brothers + 1 && !opened.has(s.key)
      const some = shut ? ordered.filter((b, i) => inChain(b) || (atLeft ? i >= ordered.length - look.brothers : i < look.brothers)) : ordered
      const open = (b: Person) => (home ? row <= 1 : inChain(b)) // farther up, their children would stand on the line between the next two
      const groups = some.map((b) => ({ b, h: household(b, row, atLeft ? 'left' : 'right', open(b)) }))
      const beside = kin.partners(s.person).filter((x) => x !== mate && !kin.slot(x.id)).map((x) => cell(row, x, null))
      const extra = shut ? [cell(row, null, null, { key: `more:${s.key}`, lines: [`${ordered.length - some.length} more`], out: s.key })] : []
      const cells = groups.flatMap((g) => g.h.cells)
      if (s === kin.you) {
        const order = byBirth([s.person, ...some]), by = new Map<Person, Cell[]>([[s.person, [me]], ...groups.map((g): [Person, Cell[]] => [g.b, g.h.cells])])
        block.splice(0, 1, ...extra, ...order.flatMap((p) => by.get(p)!))
      } else block.splice(0, 1, ...(atLeft ? [...extra, ...cells, ...beside, me] : [me, ...beside, ...cells, ...extra]))
      const coMate = !home && row === 0 && mate ? cell(row, mate, null) : null // whoever they had the next one down with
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
  low.forEach((cells, i) => { y += (i ? look.names[1] * 1.5 : below(0)) + look.over + look.under + (cells.some((c) => c.node.r) ? look.faces[2] * q : look.names[1] / 2) + look.off; for (const c of cells) c.node.y = y })

  // ---- side by side: rules nobody breaks, then the shape we'd like
  const grid = [...low.slice().reverse(), ...rows], cells = grid.flat(), at = new Map(cells.map((c, i) => [c, i]))
  const rules: Rule[] = [], wishes: Wish[] = []
  const paired = new Set(links.flatMap((l) => (l.is === 'pair' ? [l.parents.join(), [...l.parents].reverse().join()] : [])))
  for (const h of homes) if (h.parents.length === 2) paired.add(h.parents.map((p) => p.node.key).join())
  for (const row of grid) row.forEach((c, i) => { if (!i) return; const b = row[i - 1]; const tie = paired.has(`${b.node.key},${c.node.key}`)
    const dots = tie ? Math.max(b.half + c.half + look.apart, b.node.r + c.node.r + look.bar + (b.node.kind === 'name' ? b.half + look.off : look.off) + (c.node.kind === 'name' ? c.half + look.off : look.off)) : b.half + c.half + look.apart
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
    here.forEach((h, i) => { const g = here[i - 1]; if (!g) return; const a = ks(g).at(-1)!, b = ks(h)[0], room = look.corner + 8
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
  const crowd = grid.some((row) => row.reduce((s, c) => s + c.half * 2 + look.apart, 0) > right - left)
  const x = settleRows(x0, crowd ? rules.filter((r) => r.a.length > 1) : rules, wishes)
  cells.forEach((c, i) => { c.node.x = x[i] })
  const fits = !crowd && rules.every((r) => r.a.reduce((n, [i, k]) => n + x[i] * k, 0) > r.least - 1.5)

  // Brothers, sisters and second marriages can fill a row nobody expected to. Then the last row goes back to the forest.
  if (!fits && rowsUp.length > (home ? 4 : 2)) return treeLayout(kin, room, ask, rowsUp.length - 2)

  const foot = (c: Cell) => (c.node.r ? c.node.r + look.underFace + c.node.label!.h : c.node.label!.h - c.node.label!.size / 2) + 3
  for (const h of homes) links.push({ key: `${h.parents.map((p) => p.node.key).join('+')}>${ks(h)[0].node.key}`, is: 'family', parents: h.parents.map((p) => p.node.key), kids: ks(h).map((k) => k.node.key), line: h.kids.find((k) => k.node.slot)?.node.key ?? null, bus: Math.max(...h.kids.map((k) => (k.node.r ? k.node.r : k.node.label!.size / 2) + look.off)) + look.under, foot: foot(h.parents[0]) })
  for (const c of cells) if (c.node.slot?.child && cellOf.has(c.node.slot.child)) c.node.out = c.node.slot.child.key
  const kinOut = (c: Cell) => { c.node.out ??= homes.find((h) => h.kids.includes(c))?.parents[0].node.key ?? focus.key }
  cells.forEach(kinOut)

  // ---- the way down to you
  const fx = cellOf.get(focus)!.node.x
  let sy = rowY[0] + below(0) + 8 + step * 0.5
  if (!home) for (const s of steps) {
    const p = s.person, r = faceSize(p, Math.min(step * 0.37, 16)), face = r > 0, size = s.back === 0 ? 21 : step < 26 ? 17 : look.stepName, name = kin.name(p), then = p.id === 'you' || !p.name.known ? undefined : kinLine(kin.family, p)
    nodes.push({ key: s.key, id: p.id, kind: face ? 'face' : 'dot', x: fx, y: sy, r: face ? r : 3.5, forest: false, slot: s, branch: s.branch, from: 0, out: focus.key,
      label: { lines: [name], face: p.name.known || p.id === 'you' ? 'name' : 'plain', size, at: 'right', w: wide(name, size) + (then ? 10 + wide(then, look.relation, 'plain') : 0), h: size * look.lead, then, before: p.born ? String(p.born.year) : undefined } })
    sy += step
  }

  // ---- the forest
  const roots = rowsUp.flatMap((r, i) => (i === rowsUp.length - 1 ? r : [])).filter((s) => !s.again && ups(s).length)
  const ground = rowY[rowsUp.length - 1] - over(rowsUp.length - 1) - look.neck
  let years: Scene['years'] = [], zoom = 2
  if (roots.length) {
    const high = Math.max(30, ground - room.top), hs = heights(roots, high)
    const names = roots.map((s) => cellOf.get(s)!.node.x)
    const plant = (gap: number, held = true) => { const bs = roots.map((s) => grow(s, hs.y, high, gap)); const e = bs.map(span); return { bs, e, wide: settleBranches(bs, e, names, gap, left + 44, right, held) } }
    let lo = 2.5, hi = 26, best = plant(lo)
    const fits = (p: ReturnType<typeof plant>) => p.wide.over < 0.5
    if (!fits(best)) best = plant(lo, false) // more than the room holds: it runs past the edges, where a drag finds it
    else if (fits(plant(hi))) best = plant(hi); else for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2, p = plant(m); if (fits(p)) { lo = m; best = p } else hi = m }
    // A second line that only fits at another size is a second dot at this one, and from then on
    if (best.bs.some((b) => b.again.length && tangles(b))) { for (const b of best.bs) for (const a of b.again) for (const s of [a.kid.left, a.kid.right]) if (s?.again) s.own = true; return treeLayout(kin, room, ask, named) }
    best.bs.forEach((b, i) => {
      const bx = best.wide.x[i], root = b.root, kk = `${root.key}^`
      nodes.push({ key: kk, id: null, kind: 'knot', x: bx, y: ground, r: 0, forest: true, slot: null, branch: root.branch, label: null, from: 0, out: root.key })
      links.push({ key: `${root.key}|`, is: 'neck', kid: root.key, parent: kk, stem: over(rowsUp.length - 1) + 2, many: countUp(root) })
      for (const l of b.leaves) {
        const p = l.slot.person, face = hasFace(p), name = kin.name(p), lines = twoLines(name), plain = !p.name.known, w = Math.max(...lines.map((l) => wide(l, look.forestName, plain ? 'plain' : 'name')))
        nodes.push({ key: l.slot.key, id: p.id, kind: face ? 'face' : 'dot', x: bx + l.x, y: ground - l.y, r: markOf(l.slot), forest: true, slot: l.slot, branch: l.slot.branch, from: 99, out: l.slot.child === root ? kk : l.slot.child!.key,
          label: { lines, face: plain ? 'plain' : 'name', size: look.forestName, at: l.slot === l.slot.child!.left && l.slot.child!.right ? 'left' : 'right', w, h: lines.length * look.forestName * look.lead } })
        const kid = l.slot.child!
        links.push({ key: `${kid.key}^${l.slot.key}`, is: 'curve', kid: kid === root ? kk : kid.key, parent: l.slot.key, stem: kid === root ? 0 : l.stem, many: l.many })
      }
    })
    const drawn = new Set(nodes.map((n) => n.key))
    for (const b of best.bs) for (const a of b.again) {
      const first = kin.slot(a.parent.person.id)! 
      if (drawn.has(first.key) && nodes.find((n) => n.key === first.key)!.forest) links.push({ key: `${a.kid.key}~${first.key}`, is: 'again', kid: a.kid === b.root ? `${a.kid.key}^` : a.kid.key, parent: first.key, stem: a.kid === b.root ? 0 : STEM, many: 1 })
    }
    if (hs.century > 16) for (let v = Math.ceil(hs.first / 100) * 100; v <= hs.last - 20; v += 100) years.push({ year: v, y: ground - hs.at(v) })
  }
  const scene: Scene = { mode: 'tree', focus: focus.key, picked: ask.picked ?? null, nodes, links, width: W, height: room.height, zoom, years, fits }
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
