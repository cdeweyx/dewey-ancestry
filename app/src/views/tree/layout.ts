// Where everybody stands in the tree. It opens on Conor, with rows of names up to the great-grandparents and bare branches over them.
// Moved up, it's the same tree with somebody else at the bottom: rows of their parents, bare branches over the last row, and the way down to Conor under them.
import { picturesOf } from '../../data/chapters.ts'
import type { Person } from '../../data/types.ts'
import { byBirth } from '../../data/family.ts'
import { cap, yearOf } from '../../data/words.ts'
import { countUp, deep, grow, heights, steep, ups, type Branch } from './forest.ts'
import { sideSiblings, type Kin, type Slot } from './kin.ts'
import { shape } from './lines.ts'
import { look, twoLines, wide } from './look.ts'
import type { Link, Node, Scene } from './scene.ts'
import { settleRows, type Rule, type Wish } from './settle.ts'

export interface Room { width: number; height: number; /** kept clear at the edges */ top: number; bottom: number; side: number }
export interface Ask {
  /** whose place the tree has moved up to. Null is where it opens */
  focus?: string | null
  picked?: string | null
  /** whose "5 more" has been pressed. `down` is the one on the way to Conor */
  opened?: ReadonlySet<string>
}

interface Cell { node: Node; half: number; /** how far their branches reach to each side */ lo: number; hi: number }
interface Home { parents: Cell[]; kids: Cell[]; row: number }
interface Try { rows: number; q: number; /** say who they are under the name */ said: boolean; /** names beside a picture's middle go on one line */ single: boolean; /** how many brothers and sisters to a side before the rest fold */ few?: number; /** the bare branches give up some height first */ low?: boolean; last?: boolean }

const faceFile = (p: Person) => picturesOf(p).find((x) => x.face)
export const hasFace = (p: Person) => !!faceFile(p)
/** How big somebody's picture may be: never past half its own pixels, so a small one gets a smaller circle. Too small to see is no picture. */
export const faceSize = (p: Person, r: number) => { const f = faceFile(p); if (!f) return 0; return Math.min(r, (f.max ?? 9999) / 2) }

/** Brothers and sisters: the ones both parents had, and the ones only the parent on the left or the right had. */
function brood3(kin: Kin, s: Slot) {
  const all = sideSiblings(kin, s), dad = s.left?.person, mum = s.right?.person, has = (b: Person, p?: Person) => !!p && kin.parents(b).includes(p)
  const full = all.filter((b) => !dad || !mum || (has(b, dad) && has(b, mum))), viaL = all.filter((b) => !full.includes(b) && has(b, dad)); return { full, viaL, viaR: all.filter((b) => !full.includes(b) && !viaL.includes(b)) }
}
/** Where the opening tree has no room for them: a parent's other children on the side where the couple's own line comes down. */
const aside = (kin: Kin, s: Slot, b: Person) => s !== kin.you && (s === s.child?.left ? brood3(kin, s).viaR : brood3(kin, s).viaL).includes(b)
/** Where to go to find somebody: where the tree already is if their name's on it, or else up to them, or to whoever they stand beside. */
export function placeFor(kin: Kin, now: Scene | null, id: string): string | null {
  if (now?.nodes.some((n) => n.id === id && n.label)) return now.focus === kin.you.key ? null : now.focus
  const h = kin.hangs(id); if (!h || (h.chain.length ? !aside(kin, h.slot, h.chain[0]) && (h.slot.back <= 1 || (h.slot.back === 2 && h.chain.length === 1)) : h.slot.back <= 3)) return null
  return h.chain.length || ups(h.slot).length || !h.slot.child ? h.slot.key : h.slot.child.key
}

export function treeLayout(kin: Kin, room: Room, ask: Ask = {}): Scene {
  const focus = kin.at(ask.focus) ?? kin.you, home = focus === kin.you
  let best: Scene | null = null
  for (const t of home ? homeTries : upTries(focus)) {
    const s = attempt(kin, room, ask, focus, t)
    if (s?.fits) return s
    if (s) best = s
  }
  return best!
}
const homeTries: Try[] = [[1, true], [0.9, true], [0.8, true], [0.72, true], [0.8, true, true], [0.72, true, true], [0.8, false], [0.72, false], [look.least, false]].map(([q, said, low], i, all) => ({ rows: 3, q: q as number, said: said as boolean, low: !!low, single: true, last: i === all.length - 1 }))
function upTries(focus: Slot): Try[] {
  let rows = 0; for (let g = ups(focus); g.length && g.length <= look.most && rows < look.upRows; g = g.flatMap(ups)) rows++
  const out: Try[] = []
  for (let r = rows; r >= Math.min(1, rows); r--) for (const [q, single] of [[1, true], [1, false], [0.86, false], [0.72, false]] as const) out.push({ rows: r, q, said: true, single })
  // Still too wide: more of their brothers and sisters fold away
  for (const few of [1, 0]) for (let r = Math.min(2, rows); r >= Math.min(1, rows); r--) out.push({ rows: r, q: 0.72, said: true, single: false, few })
  out.at(-1)!.last = true
  return out
}

/** The way down to Conor: everybody, or the first few and the last few when it's long. */
function wayTo(focus: Slot, open: boolean): (Slot | number)[] {
  const all: Slot[] = []; for (let s = focus.child; s; s = s.child) all.push(s)
  if (open || all.length <= look.fold) return all
  const each = (look.fold - 1) / 2
  return [...all.slice(0, each), all.length - each * 2, ...all.slice(-each)]
}

function attempt(kin: Kin, room: Room, ask: Ask, focus: Slot, t: Try): Scene | null {
  const home = focus === kin.you, W = room.width, H = room.height - room.top - room.bottom, left = room.side, right = W - room.side
  const hang = ask.picked ? kin.hangs(ask.picked) : null, chain = hang && (home ? hang.slot.back <= 1 || (hang.slot.back === 2 && hang.chain.length === 1) : hang.slot === focus) ? hang.chain : []
  const opened = ask.opened ?? new Set<string>(), tight = home && right - left < 1040, brood = sideSiblings(kin, kin.you)
  const rowsUp: Slot[][] = [[focus]]
  while (rowsUp.length <= t.rows) { const n = rowsUp.at(-1)!.flatMap(ups); if (!n.length) break; rowsUp.push(n) }
  const top = rowsUp.length - 1
  const sizeOf = (row: number) => (home ? look.names : look.upNames)[Math.max(home && t.q < 1 ? 1 : 0, row)] ?? look.tight

  const steps = wayTo(focus, opened.has('down')), long = steps.length > look.long

  // ---- the people in those rows
  const nodes: Node[] = [], links: Link[] = [], rows: Cell[][] = rowsUp.map(() => []), homes: Home[] = []
  // Two side branches can also feature the same person. Keep the person ID
  // for opening their page, but give each drawing its own animation key.
  const occurrences = new Map<string, number>()
  const cell = (row: number, p: Person | null, slot: Slot | null, more?: { key: string; lines: string[]; out: string }): Cell => {
    const sister = home && row === 0 && !!p && brood.includes(p), near = !!slot || sister, known = !!p && (p.name.known || p === kin.you.person)
    const r = p ? faceSize(p, (near ? 1 : look.kinFace) * (home ? look.faces[row < 0 ? 2 : row] : look.upFaces[near ? row : 2]) * (row === 0 && !home ? Math.max(0.8, t.q) : t.q)) : 0
    const face = r > 0, bottom = !home && row === 0 && !!slot
    const size = more || !known ? look.relation + 2 : near && !(tight && row > 0) ? sizeOf(row) : Math.min(sizeOf(row), look.tight)
    const whole = !known || bottom || (home ? near && row <= 2 && !tight : t.single && face), name = more ? '' : kin.name(p!)
    const lines = more ? more.lines : whole ? [name] : twoLines(name), font = known ? 'name' : 'plain'
    const relation = p && p !== kin.you.person && known ? kin.word(p) : undefined, born = p?.born ? cap(yearOf(p.born)) : p?.died ? `Died ${yearOf(p.died)}` : undefined
    const beside = bottom && !chain.length && !kinRow(row, slot)
    const sub = home ? (whole && near && t.said && row <= 2 ? relation : undefined) : bottom ? (beside ? undefined : relation) : born, then = beside ? relation : undefined
    const w = Math.max(...lines.map((l) => wide(l, size, font)), sub ? wide(sub, look.relation, 'plain') : 0), h = lines.length * size * look.lead + (sub ? look.relationLead : 0)
    const baseKey = more?.key ?? slot?.key ?? p!.id
    const occurrence = occurrences.get(baseKey) ?? 0
    occurrences.set(baseKey, occurrence + 1)
    const node: Node = { key: occurrence ? `${baseKey}:side:${occurrence}` : baseKey, id: p?.id ?? null, kind: more ? 'more' : face ? 'face' : 'name', x: 0, y: 0, r, slot, branch: slot?.branch ?? null, label: { lines, face: font, size, at: face ? 'under' : 'row', w, h, sub, then }, from: 1, out: more?.out ?? null }
    nodes.push(node)
    const half = Math.max(r, w / 2); return { node, half, lo: half, hi: half }
  }
  /** Whether this row shows brothers and sisters: the close family does, and so does whoever's been moved up to when one of theirs is picked. */
  function kinRow(row: number, s: Slot | null) { return !!s && (home ? row <= 2 : row === 0 && chain.length > 0) }
  const low: Cell[][] = [] // rows under the first one: nieces, cousins, and theirs
  const rowOf = (r: number) => (r >= 0 ? rows[r] : (low[-r - 1] ??= []))
  const inChain = (p: Person) => chain.includes(p)
  let pending: (() => void)[] = []
  /** Somebody off the line, whoever they were with, and their children, if there's a reason to show them. */
  const household = (p: Person, row: number, side: 'left' | 'right', open: boolean): { cells: Cell[]; me: Cell } => {
    const me = cell(row, p, null), cells = [me]
    if (!open) return { cells, me }
    const mates = kin.partners(p).filter((x) => !kin.slot(x.id)), byMate = new Map<Person, Cell>()
    mates.forEach((m, i) => { const c = cell(row, m, null); byMate.set(m, c); if ((side === 'left') === (i % 2 === 0)) cells.unshift(c); else cells.push(c) })
    pending.push(() => {
      for (const u of kin.unions(p)) {
        const o = u.parents[1] ? byMate.get(u.parents[1]) : undefined
        const show = t.few === undefined || u.kids.length <= t.few + 2 ? u.kids : u.kids.filter((k, i) => inChain(k) || i <= t.few!)
        const kids = show.flatMap((k) => { const h = household(k, row - 1, side, inChain(k)); rowOf(row - 1).push(...h.cells); return h.me })
        if (show.length < u.kids.length) { const c = cell(row - 1, null, null, { key: `kids:${p.id}:${u.parents[1]?.id ?? ''}`, lines: [`${u.kids.length - show.length} more`], out: p.id }); rowOf(row - 1).push(c); kids.push(c) }
        homes.push({ parents: o ? (cells.indexOf(o) < cells.indexOf(me) ? [o, me] : [me, o]) : [me], kids, row })
      }
      for (const [m, c] of byMate) if (!kin.unions(p).some((u) => u.parents.includes(m))) links.push({ key: `${me.node.key}=${c.node.key}`, is: 'pair', parents: [c.node.key, me.node.key] })
    })
    return { cells, me }
  }

  // from the top row down, so each row is in the order its parents are
  const cellOf = new Map<Slot, Cell>()
  for (let row = top; row >= 0; row--) {
    const now = pending; pending = []
    const line = new Map<Slot, Cell[]>()
    for (const s of rowsUp[row]) {
      const me = cell(row, s.person, s); cellOf.set(s, me)
      const block = [me]; line.set(s, block)
      if (!kinRow(row, s)) continue
      const atLeft = (!home && row === 0) || !s.child || s === s.child.left
      const mate = s.child ? [s.child.left, s.child.right].find((x) => x && x !== s)?.person : null
      // brothers and sisters: the ones both parents had, then the ones only one of them had, farther out
      const { full, viaL: byL, viaR: byR } = brood3(kin, s), aside = home && s !== kin.you, viaL = aside && !atLeft ? [] : byL, viaR = aside && atLeft ? [] : byR
      const ordered = atLeft ? [...viaL, ...full] : [...full, ...viaR], past = atLeft ? viaR : viaL
      const few = t.few ?? look.brothers, shut = (ordered.length > few + 1 || (few < look.brothers && past.length > few)) && !opened.has(s.key)
      const some = shut ? ordered.filter((b, i) => inChain(b) || (atLeft ? i >= ordered.length - few : i < few)) : ordered, others = shut && few < look.brothers ? past.filter((b, i) => inChain(b) || i < few) : past, hidden = ordered.length - some.length + past.length - others.length
      const open = (b: Person) => (home ? row <= 1 : inChain(b)) // farther up, their children would stand on the line between the next two
      const groups = some.map((b) => ({ b, h: household(b, row, atLeft ? 'left' : 'right', open(b)) }))
      // The root row only lays out siblings and their households. Its own partners
      // stay on the root's page. Creating a cell here would leave it at the origin.
      const beside = s === kin.you ? [] : kin.partners(s.person).filter((x) => x !== mate && !kin.slot(x.id)).map((x) => cell(row, x, null))
      const extra = hidden ? [cell(row, null, null, { key: `more:${s.key}`, lines: [`${hidden} more`], out: s.key })] : []
      const cells = groups.flatMap((g) => g.h.cells)
      if (s === kin.you) {
        const order = byBirth([s.person, ...some]), by = new Map<Person, Cell[]>([[s.person, [me]], ...groups.map((g): [Person, Cell[]] => [g.b, g.h.cells])])
        block.splice(0, 1, ...extra, ...order.flatMap((p) => by.get(p)!))
      } else block.splice(0, 1, ...(atLeft ? [...extra, ...cells, ...beside, me] : [me, ...beside, ...cells, ...extra]))
      // Children the parent on the far side had with somebody else hang on that side
      const far = others.map((b) => ({ b, h: household(b, row, atLeft ? 'right' : 'left', open(b)) })); groups.push(...far); if (far.length) (atLeft ? block.push(...far.flatMap((g) => g.h.cells)) : block.unshift(...far.flatMap((g) => g.h.cells)))
      for (const b of beside) links.push({ key: `${s.key}=${b.node.key}`, is: 'pair', parents: atLeft ? [b.node.key, me.node.key] : [me.node.key, b.node.key] })
      const pl = s.left && cellOf.get(s.left), pr = s.right && cellOf.get(s.right)
      const kidsOf = (l: Person[]) => groups.filter((g) => l.includes(g.b)).map((g) => g.h.me)
      const sort = (l: Cell[]) => [...l].sort((a, b) => block.indexOf(a) - block.indexOf(b))
      const ps = [pl, pr].filter((x): x is Cell => !!x)
      if (ps.length) homes.push({ parents: ps, kids: sort([...kidsOf(full), ...extra, me]), row: row + 1 })
      const alone = (l: Person[], p: Cell | null | undefined) => { const kids = sort(kidsOf(l)); if (kids.length && p) homes.push({ parents: [p], kids, row: row + 1 }) } // some of them may be folded into "2 more"
      alone(viaL, pl); alone(viaR, pr)
    }
    // whoever hangs from this row's aunts and uncles goes in with the line, in the order of the row above
    const mark = rows[row].length; for (const g of now) g()
    const nieces = rows[row].splice(mark)
    const aboveRow = rows[row + 1] ?? [], kidOf = (c: Cell) => homes.find((h) => h.kids.includes(c))
    const place = (h: Home | undefined) => (h ? h.parents.reduce((a, p) => a + aboveRow.indexOf(p), 0) / h.parents.length : -1)
    const blocks = [...line].map(([s, cells]) => ({ cells, at: (() => { const p = [s.left, s.right].flatMap((x) => (x && cellOf.get(x) ? [aboveRow.indexOf(cellOf.get(x)!)] : [])); return p.length ? p.reduce((a, b) => a + b, 0) / p.length : null })() }))
    let lastAt = -1; for (const b of blocks) { b.at ??= lastAt + 0.01; lastAt = b.at }
    const groups = new Map<Home, Cell[]>(); let open: Home | undefined
    for (const c of nieces) { const h = kidOf(c) ?? kidOf(nieces[nieces.indexOf(c) + 1]) ?? open; if (h) { open = h; groups.set(h, [...(groups.get(h) ?? []), c]) } }
    rows[row] = [...blocks.map((b) => ({ cells: b.cells, at: b.at! })), ...[...groups].map(([h, cells]) => ({ cells, at: place(h) }))].sort((a, b) => a.at - b.at).flatMap((b) => b.cells)
    // parents in the line whose only child here is the line itself
    for (const s of rowsUp[row]) if (!homes.some((h) => h.kids.includes(cellOf.get(s)!))) { const ps = [s.left, s.right].flatMap((x) => (x && cellOf.get(x)) || []); if (ps.length) homes.push({ parents: ps, kids: [cellOf.get(s)!], row: row + 1 }) }
  }
  while (pending.length) { const now = pending; pending = []; for (const g of now) g() }

  // ---- how high everybody is, from the bottom up
  const over = (c: Cell) => (c.node.r ? c.node.r : c.node.label!.size / 2) + look.off, under = (c: Cell) => (c.node.r ? c.node.r + look.underFace + c.node.label!.h : c.node.label!.h - c.node.label!.size / 2)
  const most = (l: Cell[], f: (c: Cell) => number) => Math.max(0, ...l.map(f))
  // With rows of children under them, the way down starts below those
  const lowH = low.reduce((n, cells) => n + look.over + look.under + most(cells, over) + most(cells, under), 0), base = most(rows[0], under) + lowH
  const roots = rowsUp[top].filter((s) => ups(s).length), older = Math.max(0, ...roots.map(deep))
  const wants = older ? Math.max(Math.min(older, 4) * 16, Math.min(H * (home ? (t.low ? 0.14 : 0.24) : 0.15), older * 24)) : 0
  let step: number = look.step[long ? 1 : 0], forestH = wants
  /** How far a row has to be above the one under it. A child can stand in the space between two parents, so it depends on who's really over whom. */
  const pitchOf = (i: number, placed: boolean) => {
    const above = rows[i + 1], here = homes.filter((h) => h.row === i + 1)
    if (here.some((h) => h.kids.length > 1)) return most(rows[i], over) + look.over + look.under + most(above, under)
    let need = most(rows[i], over) + 34; if (!placed) return home ? Math.max(need, most(rows[i], over) + most(above, under) + 9) : need
    const boxes = (c: Cell) => { const l = c.node.label!, x = c.node.x, r = c.node.r; return r ? [[x - r, x + r, -r, r], [x - l.w / 2, x + l.w / 2 + (l.then ? 14 + wide(l.then, look.relation, 'plain') : 0), r + look.underFace, under(c)]] : [[x - l.w / 2, x + l.w / 2 + (l.then ? 14 + wide(l.then, look.relation, 'plain') : 0), -l.size / 2, under(c)]] }
    const down = [...rows[i].flatMap(boxes), ...homes.filter((h) => h.row === i && h.parents.length === 2).map((h) => [h.parents[0].node.x, h.parents[1].node.x, -3, 3])]
    for (const a of above) { const gap = here.some((h) => h.parents.length === 1 && h.parents[0] === a) ? 22 : 9; for (const u of boxes(a)) for (const d of down) if (u[0] < d[1] + 8 && u[1] > d[0] - 8) need = Math.max(need, u[3] - d[2] + gap) }
    return need
  }
  /** Shares out the height. False when there isn't enough. */
  const stack = (placed: boolean) => {
    const pitch = rows.slice(0, -1).map((_, i) => pitchOf(i, placed)), need = base + pitch.reduce((a, b) => a + b, 0) + most(rows[top], over)
    step = look.step[long ? 1 : 0]
    const spareFor = () => H - need - (steps.length ? steps.length * step + 14 : 0) - wants
    while (spareFor() < 0 && steps.length && step > 24) step--
    let spare = spareFor(); if (spare < 0 && !t.last) return false
    const ease = Math.max(0, Math.min(home ? 14 : 20, spare / (top + 2.5)))
    forestH = Math.max(12, Math.min(wants + spare - ease * top, older * 34 + 20))
    spare = Math.max(0, (older ? wants - forestH : 0) + spare - ease * top)
    let y = room.height - room.bottom - (steps.length ? steps.length * step + 14 : 0) - base - spare * 0.4
    rows.forEach((cells, i) => { if (i) y -= pitch[i - 1] + ease; for (const c of cells) c.node.y = y })
    y = rows[0][0].node.y + most(rows[0], under); low.forEach((cells) => { y += look.over + look.under + most(cells, over); for (const c of cells) c.node.y = y; y += most(cells, under) })
    return true
  }
  if (!stack(false)) return null
  const ground = (s: Slot) => { const c = cellOf.get(s)!; return c.node.y - over(c) + (c.node.r ? 0 : 2) }

  // ---- the bare branches. Each has the space over its own name to itself, so nobody's leans over a neighbor
  const topRow = rows[top], room2 = right - left, wideFor = home ? Math.min(room2, Math.max(W * look.homeWide, 800)) : room2
  let bs: Branch[] = [], gap: number = look.twigGap[1], hs = heights(roots, forestH)
  const spread = (g: number) => { gap = g; bs = roots.map((s) => grow(s, hs, forestH + 40, g)); for (const c of topRow) c.lo = c.hi = c.half; for (const b of bs) { const c = cellOf.get(b.root)!; c.lo = Math.max(c.half, g - b.lo); c.hi = Math.max(c.half, b.hi + g) } return topRow.reduce((n, c, i) => n + c.lo + c.hi + (i ? look.apart * 0.5 : 0), 0) }
  const widest = () => { let [lo, hi] = look.twigGap as readonly number[]; if (spread(hi) > wideFor) { for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (spread(m) > wideFor) hi = m; else lo = m } spread(lo) } }
  /** Where a join comes out wide and flat, whoever's over it goes higher, and everybody over them, as far as there's height for it. */
  const rise = () => { const floors = new Map<Slot, number>(); for (let i = 0; i < 3 && steep(bs, hs, floors); i++) { for (let part = 1; part > 0.2; part -= 0.25) { const to = heights(roots, forestH, new Map([...floors].map(([s, v]) => [s, v * part]))); if (Math.max(...to.values()) <= forestH + 1) { hs = to; spread(gap); break } } } }
  if (roots.length) { widest(); rise() }
  if (!t.last && topRow.reduce((n, c) => n + c.lo + c.hi, 0) > room2 + 1) return null

  // ---- side by side: rules nobody breaks, then the shape we'd like
  const grid = [...low.slice().reverse(), ...rows], cells = grid.flat(), at = new Map(cells.map((c, i) => [c, i]))
  const wayWide = look.stepFace[0] + 12 + Math.max(0, ...steps.map((s) => (typeof s === 'number' ? 0 : wide(kin.name(s.person), look.stepName) + 10 + wide(kin.word(s.person), look.relation, 'plain'))))
  let between = look.couples
  const solve = () => {
    const rules: Rule[] = [], wishes: Wish[] = [], paired = new Set(links.flatMap((l) => (l.is === 'pair' ? [l.parents.join(), [...l.parents].reverse().join()] : [])))
    for (const h of homes) if (h.parents.length === 2) paired.add(h.parents.map((p) => p.node.key).join())
    const wed = new Set([...paired].flatMap((k) => k.split(',')))
    for (const row of grid) row.forEach((c, i) => {
      if (!i) return
      const b = row[i - 1], tie = paired.has(`${b.node.key},${c.node.key}`), leg = (x: Cell) => (x.node.kind === 'name' ? x.half : x.node.r) + look.off
      const beside = b.node.label!.then ? wide(b.node.label!.then, look.relation, 'plain') + 12 : 0
      const names = Math.max(b.half + c.half + (!tie && wed.has(b.node.key) && wed.has(c.node.key) ? between : look.apart), tie ? leg(b) + leg(c) + look.bar : 0) + beside, least = row === topRow ? Math.max(names, b.hi + c.lo) : names
      rules.push({ a: [[at.get(c)!, 1], [at.get(b)!, -1]], least })
      if (!row.some((x) => x.node.slot) || !b.node.slot || !c.node.slot) wishes.push({ a: [[at.get(c)!, 1], [at.get(b)!, -1]], is: names + (tie ? 10 : 4), pull: 0.12 })
    })
    const drop = (h: Home): [number, number][] => h.parents.map((p) => [at.get(p)!, 1 / h.parents.length])
    /** the middle of the space between two names isn't quite the middle between two people */
    const off = (h: Home) => { if (h.parents.length < 2) return 0; const [a, b] = [...h.parents].sort((p, q) => at.get(p)! - at.get(q)!); return (shape(a.node).reach - shape(b.node).reach) / 2 }
    const ks = (h: Home) => [...h.kids].sort((a, b) => at.get(a)! - at.get(b)!)
    const less = (a: [number, number][], b: [number, number][], least: number) => rules.push({ a: [...b, ...a.map(([i, k]): [number, number] => [i, -k])], least })
    for (const row of new Set(homes.map((h) => h.row))) {
      // Two families' lines in the same gap never touch
      const m = (h: Home) => h.parents.reduce((s, p) => s + rowOf(row).indexOf(p), 0) / h.parents.length
      homes.filter((h) => h.row === row).sort((a, b) => m(a) - m(b) || at.get(a.kids[0])! - at.get(b.kids[0])!).forEach((h, i, here) => {
        const g = here[i - 1]; if (!g) return; const a = ks(g).at(-1)!, b = ks(h)[0], keep = look.corner + 8
        if (at.get(a)! < at.get(b)!) { less(drop(g), [[at.get(b)!, 1]], keep + off(g)); less([[at.get(a)!, 1]], drop(h), keep - off(h)); less(drop(g), drop(h), keep + off(g) - off(h)) }
      })
    }
    for (const h of homes) {
      const k = ks(h), line = h.kids.find((c) => c.node.slot), a = drop(h)
      if (k.length === 1) { rules.push({ a: [...a, [at.get(k[0])!, -1]], least: -off(h) }, { a: [...a.map(([i, v]): [number, number] => [i, -v]), [at.get(k[0])!, 1]], least: off(h) }); continue } // an only child stands right under them
      wishes.push({ a: [...a, [at.get(k[0])!, -0.5], [at.get(k.at(-1)!)!, -0.5]], is: -off(h), pull: 0.6 })
      if (line && !home) wishes.push({ a: [...a, [at.get(line)!, -1]], is: -off(h), pull: 0.4 })
    }
    // What's left over in the last row goes between its people, a little to each
    const mid = (left + right) / 2, widths = topRow.reduce((n, c, i) => n + (i ? topRow[i - 1].hi + c.lo : 0), 0), more = Math.min(home ? 18 : 60, Math.max(0, (room2 - widths - topRow[0].lo - topRow.at(-1)!.hi) / Math.max(1, topRow.length)))
    const total = widths + more * (topRow.length - 1) + topRow[0].lo + topRow.at(-1)!.hi; let x1 = mid - total / 2 + topRow[0].lo
    topRow.forEach((c, i) => { if (i) x1 += topRow[i - 1].hi + c.lo + more; if (top) wishes.push({ a: [[at.get(c)!, 1]], is: x1, pull: 0.35 }) })
    if (!home) { const f = at.get(cellOf.get(focus)!)!; wishes.push({ a: [[f, 1]], is: mid, pull: 4 }); rules.push({ a: [[f, -1]], least: -(right - wayWide) }) }
    for (const c of cells) { const [lo, hi] = topRow.includes(c) ? [c.lo, c.hi] : [c.half, c.half + (c.node.label!.then ? wide(c.node.label!.then, look.relation, 'plain') * 2 + 24 : 0) / 2]; rules.push({ a: [[at.get(c)!, 1]], least: left + lo }, { a: [[at.get(c)!, -1]], least: -(right - hi) }) }
    const x = cells.map(() => mid); for (const row of grid) row.forEach((c, i) => { x[at.get(c)!] = mid + (i - (row.length - 1) / 2) * 90 })
    // A brood too wide for the room runs past its edge, and everything else still holds
    const crowd = grid.some((row) => row.reduce((s, c, i) => s + (row === topRow ? c.lo + c.hi : c.half * 2 + (i ? look.apart : 0)), 0) > room2 + 1)
    settleRows(x, crowd ? rules.filter((r) => r.a.length > 1) : rules, wishes)
    cells.forEach((c, i) => { c.node.x = x[i] })
    return !crowd && rules.every((r) => r.a.reduce((n, [i, k]) => n + x[i] * k, 0) > r.least - 1.5)
  }
  const settle = () => { let ok = solve(); if (!ok && between > look.apart) { between = look.apart; ok = solve() } while (!ok && roots.length && gap > look.twigGap[0] + 0.1) { spread(Math.max(look.twigGap[0], gap * 0.8)); ok = solve() } return ok }
  let fits = settle()
  if (!fits && !t.last) return null
  // Now that everybody has a side, the rows can move up or down to where they really fit, and the branches with them
  if (!home && top) for (let i = 0; i < 2; i++) { const was = forestH; if (!stack(true)) return null; if (!roots.length || Math.abs(was - forestH) < 0.5) break; hs = heights(roots, forestH); widest(); rise(); fits = settle(); if (!fits && !t.last) return null }
  if (!home && top && !stack(true)) return null
  const y0 = rows[0][0].node.y

  for (const h of homes) { const k = [...h.kids].sort((a, b) => at.get(a)! - at.get(b)!), slot = h.parents.find((p) => p.node.slot)?.node.slot
    links.push({ key: `${h.parents.map((p) => p.node.key).join('+')}>${k[0].node.key}`, is: 'family', parents: h.parents.map((p) => p.node.key), kids: k.map((x) => x.node.key), line: k.find((x) => x.node.slot)?.node.key ?? null, back: slot?.back ?? 0 }) }
  for (const c of cells) c.node.out ??= c.node.slot?.child && cellOf.has(c.node.slot.child) ? c.node.slot.child.key : (homes.find((h) => h.kids.includes(c))?.parents[0].node.key ?? homes.find((h) => h.parents.includes(c))?.parents.find((p) => p !== c)?.node.key ?? focus.key)

  // ---- the way down to Conor
  const fx = cellOf.get(focus)!.node.x; let sy = y0 + base + 14 + step * 0.5, was = focus.key
  for (const s of steps) {
    const more = typeof s === 'number', p = more ? null : s.person, r = p ? faceSize(p, Math.min(look.stepFace[long ? 1 : 0], step * 0.42)) : 0, me = s === kin.you
    const name = more ? `${s} More` : me ? `Back to ${kin.name(p!)}` : kin.name(p!), plain = more || (!p!.name.known && !me), size = plain ? look.relation + 2 : Math.min(look.stepName, step * 0.72), then = more || me || plain ? undefined : kin.word(p!), key = more ? 'more:down' : s.key
    nodes.push({ key, id: p?.id ?? null, kind: more ? 'more' : r ? 'face' : 'name', x: fx, y: sy, r: r || (more ? 0 : 5), slot: more ? null : s, branch: more ? null : s.branch, from: 1, out: focus.key, label: { lines: [name], face: plain ? 'plain' : 'name', size, at: 'right', w: wide(name, size, plain ? 'plain' : 'name') + (then ? 10 + wide(then, look.relation, 'plain') : 0), h: Math.max(size * look.lead, step), then, link: me || undefined } })
    links.push({ key: `|${key}`, is: 'spine', from: was, to: key, first: was === focus.key }); was = key; sy += step
  }

  const overs: Scene['over'] = []
  for (const b of bs) {
    const { x } = cellOf.get(b.root)!.node, g = ground(b.root), w = Math.max(0, look.press - (b.hi - b.lo)) / 2
    for (const l of b.leaves) {
      nodes.push({ key: l.slot.key, id: l.slot.person.id, kind: 'twig', x: x + l.x, y: g - l.y, r: 0, slot: l.slot, branch: l.slot.branch, label: null, from: 1, out: l.slot.child!.key })
      links.push({ key: `${l.slot.child!.key}^${l.slot.key}`, is: 'twig', kid: l.slot.child!.key, parent: l.slot.key, many: l.many, back: l.slot.back, root: b.root.key })
    }
    overs.push({ root: b.root.key, id: b.root.person.id, many: countUp(b.root), x0: x + b.lo - w, x1: x + b.hi + w, y0: g - Math.max(look.press, b.top) - 6, y1: g })
  }
  return { mode: 'tree', focus: focus.key, nodes, links, over: overs, width: W, height: room.height, fits, zoom: 2.5 }
}
