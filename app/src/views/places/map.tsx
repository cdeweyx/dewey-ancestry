import type { CSSProperties } from 'preact'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { useTextScale } from '../../ui/text-scale.ts'
import type { Family } from '../../data/family.ts'
import { during, leaders, type Places, type Stay, unplaced, type Voyage, type Way } from './count.ts'
import type { Close, Files, Land } from './files.ts'
import { along, bends, between, type Box, type Cam, close, cross, type Dot, edgeSpots, fitFor, GAP, lay, LEAN, leanFor, lengthOf, linesOf, type Own, roomFor, roundOf, type Side, SOFT, whole } from './lay.ts'
import { toPlane } from './plane.ts'
import { Circle } from './shown.tsx'
import { cantPlace, dims, lookOf, type Look, markSay, people } from './say.ts'

/** Everything about sizes and how the map moves, in one place. */
const LOOK = { /** How near a mouse comes to a place that waits before it shows, and how near when something else is under the mouse */ found: 22, over: 9, dot: 4.4, least: 26, grow: 6.1, most: 78, few: 5, nearer: 2.4, move: 620, fade: 180 }
const AGE = 100
/** Beside a page, a name that leads starts at least this far from the window's edge. */
const EDGE = 16
/** What each of somebody's own places keeps clear on every side, and the room a ship's name takes above or below its line. */
const CLEAR = 16, SAID = 34
/** What the years take of the window's right side, and the little more that names keep clear. */
const YEARS_AIR = 9
/** Where the arrow sits for a place past the window's left edge. */
const PAST = 22

/** The middle of where a place's people were. A state's own middle only counts when there's nothing closer. */
const middle = (stays: Stay[]): [number, number] | null => {
  const all = stays.flatMap((s) => s.spots).filter((s) => s.lat != null && s.lon != null), good = all.filter((s) => s.close !== 'region'), p = (good.length ? good : all).map((s) => toPlane(s.lat!, s.lon!))
  return p.length ? [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length] : null
}
/** How wide some words are, so a name's room is known before it's drawn. */
let pen: CanvasRenderingContext2D | null | undefined
const wide = (text: string, px: number, face: 'Goudy' | 'Hanken') => {
  if (pen === undefined) pen = document.createElement('canvas').getContext?.('2d') ?? null
  if (!pen) return text.length * px * (face === 'Goudy' ? 0.51 : 0.54)
  pen.font = `${face === 'Goudy' ? 400 : 550} ${px}px ${face}`; return pen.measureText(text).width
}

interface Mark { id: string; path: string[]; name: string[]; count: string; say: string; px: number; /** how many people */ n: number; x: number; y: number; d: number; kind: 'lead' | 'dot' | 'town' | 'around' | /** past the window's left edge, so its name waits there with an arrow */ 'far'; look: Look | null; round?: Land; under?: { w: number; h: number }; w: number; h: number; side: Side; /** how far its name sits off center */ lean?: number; /** too few people to show while every year is on */ waits?: boolean; dim: boolean }
interface Ship { id: string; name: string; /** the ships on this line, each with a page of its own */ on: Voyage[]; landed: boolean; /** nobody on it is being looked for, or another ship is open */ dim: boolean; /** it's the one that's open, or theirs */ kept: boolean; d: string; ends: [[number, number], [number, number]]; /** from here to there it fades */ fade: [[number, number], [number, number]] | null; to: [number, number]; x: number; y: number; turn: number; dy: number; /** the same ship with its name further along */ at(more: number, /** above the line instead */ over?: boolean): Ship; /** no room for its name */ unsaid?: boolean }
interface Scene { id: string; /** changes whenever the map has moved */ key: string; cam: Cam; marks: Mark[]; ships: Ship[] }
interface Route { ships: Voyage[]; line: Way & { narrow?: Way } }
/** Two ships on the same way in the same year share a line. */
function routesOf(voyages: Voyage[]): Route[] {
  const by = new Map<string, Voyage[]>()
  for (const v of voyages) { const k = [v.year, v.from.name, v.to.name].join(); by.set(k, [...(by.get(k) ?? []), v]) }
  return [...by.values()].map((ships) => { const a = toPlane(...ships[0].from.at), b = toPlane(...ships[0].to.at); return { ships, line: ships.find((v) => v.line)?.line ?? { way: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.12], b], t: 0.5, dy: -10 } } })
}
const srcs = (l: Land) => l.sizes.map((s) => `${s.src} ${s.w}w`).join(', ')
/** Fetches a close picture as soon as somebody looks like they'll want it. */
const warmed = new Set<string>()
const warm = (l: Land | undefined, width: number) => { if (!l || warmed.has(l.sizes[0].src)) return; warmed.add(l.sizes[0].src); const i = new Image(); i.sizes = `${Math.round(width)}px`; i.srcset = srcs(l) }

interface Props { f: Family; /** whoever is being looked for, or whose page is open */ lit: ReadonlySet<string> | null; places: Places; files: Files; /** what's open over it: a district's id, `crossings`, or nothing */ open: string; /** the town in it, or the ship, whose page is open */ part: string | null; still: boolean; start: number; /** the room a person's page takes */ right: number; /** the room Find Someone takes */ looking: number; /** the room a place's page takes */ side: number; onPlace(path: string[]): void; /** its picture didn't come */ onGone(): void }
/** The computer's map: one painted picture, held still while the years run. A place opens by moving in close, and the browser does all the moving by itself. */
export function PlacesMap({ f, lit, places, files, open, part, still, start, right, looking, side, onPlace, onGone }: Props) {
  const text = useTextScale(), YEARS = Math.max(117, 51 * text + 66)
  const countHeight = 19 * text, shipSize = 19 * text
  // What an open page leaves of the map, from the frame's own numbers.
  const edge = useRef({ top: 0, side: 0, foot: 0 }), roomIn = (W: number, H: number): Box => [24, edge.current.top, W - side - edge.current.side, H - edge.current.foot]
  const lands = files.lands!, box = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number] | null>(null), [age, setAge] = useState<number | null>(null), [, fonts] = useState(0)
  useLayoutEffect(() => {
    const el = box.current!, fit = () => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; const s = getComputedStyle(el), px = (n: string) => parseFloat(s.getPropertyValue(n)) || 0; edge.current = { top: px('--dw-page-top'), side: px('--panel-side'), foot: px('--panel-foot') }; setSize((s) => (s?.[0] === w && s[1] === h ? s : [w, h])) }
    fit(); const watch = new ResizeObserver(fit); watch.observe(el)
    let on = true; document.fonts?.ready.then(() => { if (on) fonts((n) => n + 1) })
    return () => { on = false; watch.disconnect() }
  }, [])
  const began = useRef(start)
  useEffect(() => { if (began.current !== start) { began.current = start; setAge(null) } }, [start])

  const routes = useMemo(() => routesOf(files.atlas.voyages), [files]), lost = useMemo(() => unplaced(places), [places]), lead = useMemo(() => new Set(leaders(places)), [places])
  const spots = useMemo(() => places.areas.filter((a) => !lost.includes(a)).flatMap((a) => { const m = middle(a.stays), at = files.atlas.areas.find((r) => r.id === a.id)?.spot; return m ? [{ a, m, at }] : [] }), [places, files])
  const ages = useMemo(() => {
    const ys = places.areas.flatMap((a) => (a.from === null ? [] : [a.from, a.to!])), out: number[] = []
    if (ys.length) for (let y = Math.floor(Math.min(...ys) / AGE) * AGE; y <= Math.max(...ys); y += AGE) if (places.areas.some((a) => during(a.stays, y, y + AGE - 1).length)) out.push(y)
    return out
  }, [places])

  // Somebody's page over a place's shows their whole life, unless all of it was right there.
  const theirs = right > 0 && lit ? spots.filter((s) => !dims(lit, s.a.stays)) : [], aboard = right > 0 && lit ? routes.filter((r) => r.ships.some((s) => s.people.some((id) => lit.has(id)))) : [], life = theirs.length + aboard.length > 0
  const at = life && !(theirs.length === 1 && theirs[0].a.id === open && !aboard.length) ? '' : open
  const area = places.byId.get(at), near: Close | undefined = area && lands.close[area.id], [W, H] = size ?? [0, 0]
  // When the view bar grows into the bottom link, give that link its own row.
  const lift = W / 2 < 560 * text + 32
  const scene = !size ? null : sceneOf()
  function sceneOf(): Scene {
    const chosen = at === 'crossings' && files.atlas.voyages.some((v) => v.id === part) ? part : null
    const home = whole(W, H, lands.map), room: Box = roomIn(W, H), scaleOf = (k: number) => (k < 0.85 ? k : Math.min(1.3, k ** 0.6)), mx = (room[0] + room[2]) / 2, my = (room[1] + room[3]) / 2
    if (area && !lost.includes(area)) {
      const mid = spots.find((s) => s.a === area)?.m ?? [720, 450], cam = near ? close(W, H, near, room) : { k: home.k * LOOK.nearer, x: Math.min(mx - mid[0] * home.k * LOOK.nearer, -lands.map.x * home.k * LOOK.nearer), y: my - mid[1] * home.k * LOOK.nearer }
      const towns = area.parts.filter((p) => p.lat != null && p.lon != null), many = towns.length > 20, marks: Mark[] = []
      const add = (id: string, path: string[], name: string, around: boolean, stays: Stay[], x: number, y: number) => {
        const n = stays.length, r = 4 + 1.3 * Math.sqrt(n), px = (n > 6 ? 26 : many ? 20 : 22) * text, say = `${around ? 'Around ' : ''}${around ? name.replace(/^The /, 'the ') : name}`
        marks.push({ id, path, name: [say], count: '', n, say: markSay(f, name, around, stays, stays), px, x: x * cam.k + cam.x, y: y * cam.k + cam.y, d: 2 * (around ? r * 1.7 : r), kind: around ? 'around' : 'town', look: null, w: wide(say, px, 'Goudy') + 6, h: px + 4, side: 'r', dim: dims(lit, stays) })
      }
      for (const p of towns) add(`${area.id}/${p.id}`, [area.id, p.id], p.name, p.around, p.stays, ...toPlane(p.lat!, p.lon!))
      if (!towns.length) add(area.id, [area.id], area.name, true, area.stays, mid[0], mid[1])
      return place({ id: area.id, key: area.id, cam, marks, ships: [] }, [room[2], 0, W, H])
    }
    // A person's page covers the right of the map, so the map makes room for everywhere they lived and every ship they came on.
    const sizeOf = (big: boolean, n: number, scale: number) => (big ? scale * Math.min(LOOK.most, Math.max(LOOK.least, LOOK.grow * Math.sqrt(n))) : LOOK.dot)
    const own = at || !life ? [] : [...theirs.map(({ a, m, at: put }): Own => { const big = lead.has(a), r = sizeOf(big, a.stays.length, scaleOf(home.k)), half = (big ? Math.max(r, wide(a.name, 28 * text, 'Goudy') / 2) : r) + CLEAR; return { x: put?.x ?? m[0], y: put?.y ?? m[1], needs: [half, r + CLEAR, half, r + (big ? 66 * text : CLEAR)] } }), ...aboard.flatMap((r) => r.line.way.map(([x, y]): Own => ({ x, y, needs: [CLEAR, SAID * text, CLEAR, SAID * text] })))]
    const build = (cam: Cam, year: number | null): Mark[] => {
      const marks: Mark[] = [], small = cam.k < 0.95, scale = scaleOf(cam.k)
      for (const { a, m, at: put } of spots) {
        const now = year === null ? a.stays : during(a.stays, year, year + AGE - 1), n = now.length; if (!n) continue
        const big = lead.has(a), r = sizeOf(big, n, scale), dim = dims(lit, a.stays)
        const px = (!big ? 17 : a.first && year === null ? (cam.k < 0.85 ? 28 : 32) : r > 45 * scale ? 28 : 23) * text, name = big && put?.wrap ? a.name.split(/ (?=\S+$)/) : [a.name], [x, y] = put ? [put.x, put.y] : m
        // A name beside its circle in the whole map goes under it once the circle is small.
        const want = big && put?.side === 'l' && r < 50 ? 'b' : put?.side ?? files.atlas.sides?.[a.id]
        marks.push({ id: a.id, path: [a.id], name, count: big ? people(n) : '', n, say: markSay(f, a.name, false, now, a.stays), px, x: x * cam.k + cam.x, y: y * cam.k + cam.y, d: 2 * r, kind: big ? 'lead' : 'dot', look: big ? lookOf(f, files, a.id, undefined, true) : null, round: big ? lands.round[a.id] : undefined, w: Math.max(...name.map((t) => wide(t, px, 'Goudy')), big ? wide(people(n), 15 * text, 'Hanken') : 0) + 2, h: big ? px * name.length + countHeight : 18 * text, under: big ? { w: wide(people(n), 15 * text, 'Hanken'), h: countHeight } : undefined, side: want ?? 'r', lean: (small && put?.lean) || 0, waits: !big && year === null && n < LOOK.few && !(own.length && !dim), dim })
      }
      return marks
    }
    // The whole map moves over just enough that no place that leads, or its name, is under the years.
    const rest = ages.length > 1 ? fitFor(build(home, null).filter((m) => m.kind === 'lead').map((m) => besideYears(m, home, W, H)), [0, H / 2 - 1e4, W - YEARS, H / 2 + 1e4], home, H, lands.map) : home
    const cam = own.length ? fitFor(own, [0, room[1], W - right, room[3]], rest, H, lands.map) : at ? { ...home } : rest, small = cam.k < 0.95
    if (at === 'crossings' && routes.length) { const p = routes.flatMap((r) => r.line.way), mid = (i: 0 | 1) => (Math.min(...p.map((q) => q[i])) + Math.max(...p.map((q) => q[i]))) / 2; cam.x = mx - mid(0) * cam.k }
    const marks = build(cam, age)
    // Shrinking the whole map to fit two or three places far to the west would cost everybody else a fifth of it, so those say their names at its edge.
    if (!at && !own.length) for (const m of marks) if (m.kind === 'dot' && m.x < PAST / 2) Object.assign(m, { kind: 'far', x: PAST, waits: false } satisfies Partial<Mark>)
    const half = (m: Mark) => (m.kind === 'lead' ? Math.max(m.d, m.w) / 2 : m.d / 2), over = looking || right
    // With a page open the map moves over, and a picture cut by the page or by the edge of the window would be a sliver with no name, so it goes whole. One that leads can lean its name in from the edge first.
    const seen = at ? marks.filter((m) => m.x - m.d / 2 > 4 && m.x - m.w / 2 > (m.kind === 'lead' ? EDGE - LEAN : 4)) : over ? marks.filter((m) => (own.length && !m.dim) || (m.x + half(m) < W - over - 6 && (!own.length || m.x - half(m) > 4))) : marks
    const ships = routes.flatMap((r, i): Ship[] => {
      const v = r.ships[0]; if (age !== null && !r.ships.some((s) => s.year >= age && s.year < age + AGE)) return []
      const thin = (small && r.line.narrow) || r.line, drop = small ? thin.drop ?? 0 : 0, l = { ...thin, way: thin.way.map(([x, y]): [number, number] => [x, y + drop]) }, at = (p: [number, number]): [number, number] => [p[0] * cam.k + cam.x, p[1] * cam.k + cam.y], way = bends(l.way.map(at)), long = lengthOf(way), mine = !!chosen && r.ships.some((s) => s.id === chosen), theirs = !!lit && r.ships.some((s) => s.people.some((id) => lit.has(id))), fade = l.fade?.map(([x, y]) => at([x, y + drop])) as Ship['fade'], name = `${r.ships.map((s) => s.ship).join(' and ')}, ${v.year}`
      const named = (t: number, dy = l.dy): Ship => {
        const p = along(way, t), half = wide(name, shipSize, 'Goudy') / 2 / long, p1 = along(way, Math.max(0, t - half)), q = along(way, Math.min(0.999, t + half)); let turn = (Math.atan2(p1[1] - q[1], p1[0] - q[0]) * 180) / Math.PI; if (turn > 90) turn -= 180; if (turn < -90) turn += 180
        return { id: `${i}`, name, on: r.ships, landed: v.landed, dim: chosen ? !mine : !!lit && !theirs, kept: mine || (!!right && theirs), ends: [way[0][0], way.at(-1)![3]], d: `M${way[0][0]}${way.map((g) => `C${g[1]} ${g[2]} ${g[3]}`).join('')}`, fade: v.landed ? null : fade ?? [along(way, .62), along(way, .96)], to: at(l.way.at(-1)!), x: p[0], y: p[1], turn, dy: dy * text, at: (more, over) => named(l.t + more, over ? -10 : l.dy) }
      }
      return [named(l.t)]
    })
    return place({ id: at === 'crossings' ? at : 'all', key: at === 'crossings' ? at : `all ${[(cam.k - home.k) * 1000, cam.x - home.x, cam.y - home.y].map(Math.round).join(' ')}`, cam, marks: seen, ships: over && !at ? ships.filter((q) => q.kept || !q.dim || Math.max(q.ends[0][0], q.ends[1][0]) < W - over) : ships }, at ? [room[2], 0, W, H] : over ? [W - over, 0, W, H] : null, own.length > 0)
  }
  function yearsBox(W: number, H: number): Box { return [W - YEARS - YEARS_AIR, H / 2 - ages.length * 22 - 40, W, H / 2 + ages.length * 22 + 40] }
  /** The room a place that leads needs on the whole map: its picture and its name clear of the years, and its name clear of the window's left edge. A name over or under its picture can lean. */
  function besideYears(m: Mark, home: Cam, W: number, H: number): Own {
    const r = m.d / 2, name = roomFor({ ...m, r }, m.side), lean = m.side === 'b' || m.side === 't' ? LEAN - 0.1 : 0, bar = yearsBox(W, H), by = (y0: number, y1: number) => y0 < bar[3] && y1 > bar[1]
    return { x: (m.x - home.x) / home.k, y: (m.y - home.y) / home.k, needs: [Math.max(r, m.x - name[0] - lean) + EDGE, 0, Math.max(by(m.y - r, m.y + r) ? r + 2 : r - YEARS, name[2] - m.x + (by(name[1], name[3]) ? YEARS_AIR - lean : -YEARS)), 0] }
  }
  /** Where every name goes, clear of the frame's own controls and of each other. With somebody's page open (`life`), their own places and ships go first. */
  function place(s: Scene, taken: Box | null, life = false): Scene {
    const blocked: Box[] = [[0, 0, 246, 80], [W - 236 * text, 0, W, 74], [W / 2 - 350 * text, H - 80, W / 2 + 350 * text, H], ...(s.id === 'all' ? [yearsBox(W, H), [0, H - (lift ? 144 : 80), 240 * text, H]] as Box[] : []), ...(taken ? [taken] : [])]
    const said = (q: Ship): Box[] => { const w = wide(q.name, shipSize, 'Goudy') / 2, a = (q.turn * Math.PI) / 180; return [-0.8, -0.4, 0, 0.4, 0.8].map((t): Box => { const x = q.x + Math.cos(a) * w * t - Math.sin(a) * q.dy, y = q.y + Math.sin(a) * w * t + Math.cos(a) * q.dy; return [x - w / 5 - 2, y - 17 * text, x + w / 5 + 2, y + 7 * text] }) }
    const wider = (b: Box, by: number): Box => [b[0] - by, b[1] - by, b[2] + by, b[3] + by]
    // The most room first, then less, before it would ever touch one.
    const spotsFor = (q: Ship) => [q, ...[0.02, -0.02, 0.04, -0.04, 0.06, -0.06, 0.09, 0.12, -0.12, 0.18, -0.18, 0.24, -0.24, 0.3, 0.36].map((t) => q.at(t)), ...[0.06, 0.1, -0.1, 0.2].map((t) => q.at(t, true))]
    /** Names some places and ships, clear of every one named before them. */
    const words: Box[] = [], names = (marks: Mark[], ships: Ship[]): Ship[] => {
      const all = [...blocked, ...words]
      for (const m of marks) if (m.kind === 'lead') m.lean = leanFor({ ...m, r: m.d / 2 }, all, life ? 0 : EDGE)
      const past = marks.filter((m) => m.kind === 'far'), dots = marks.filter((m) => !m.waits && m.kind !== 'far').map((m): Dot => ({ id: m.id, lead: m.kind === 'lead', n: m.n, x: m.x, y: m.y, r: m.kind === 'around' ? 4 : m.d / 2, w: m.w, h: m.h, under: m.under, side: m.side, lean: m.lean, soft: m.kind === 'around' }))
      // A ship's name slides along its line until it's clear of the places that lead and of every other ship's. One with no room at all isn't said.
      const pics = dots.filter((q) => q.lead), firm = life && marks.some((m) => !m.dim) ? dots : pics, first = lay(firm, W, H, all), sure = firm.flatMap((q) => (['none', 'under'].includes(first.get(q.id)!) ? [] : linesOf(q, first.get(q.id)!))), told: Box[] = []
      const meets = (q: Ship, by: number, keepNames = true) => said(q).some((a) => all.some((b) => cross(a, b)) || told.some((b) => cross(a, wider(b, 4))) || (keepNames && sure.some((b) => cross(a, wider(b, by)))) || firm.some((p) => Math.hypot(p.x - Math.max(a[0], Math.min(p.x, a[2])), p.y - Math.max(a[1], Math.min(p.y, a[3]))) < p.r + by))
      const done = ships.map((q) => {
        const spots = spotsFor(q)
        // With larger type, move a place name to another side before losing a crossing.
        for (const by of [10, 7, 4, ...(text > 1 ? [0] : [])]) {
          const to = spots.find((x) => !meets(x, by || 4, by > 0))
          if (to) { told.push(...said(to)); return to }
        }
        return { ...q, unsaid: true }
      })
      const reach = (m: Mark) => m.x + m.d / 2 + GAP + m.w, level = edgeSpots(past.map((m) => ({ id: m.id, y: m.y, w: reach(m) })), H, [...all, ...sure, ...told, ...pics.flatMap(roundOf)])
      for (const m of past) m.y = level.get(m.id)!
      const sides = lay(dots, W, H, [...all, ...(text > 1 ? told : []), ...past.map((m): Box => [0, m.y - 13, reach(m), m.y + 13])], told)
      for (const m of marks) m.side = m.kind === 'far' ? 'r' : sides.get(m.id) ?? 'under'
      words.push(...told, ...dots.flatMap((q) => [...roundOf(q), ...(['none', 'under'].includes(sides.get(q.id)!) ? [] : linesOf(q, sides.get(q.id)!))])); return done
    }
    if (life) {
      const own = s.marks.filter((m) => !m.dim), mine = names(own, s.ships.filter((q) => q.kept))
      // Somebody else's picture never sits on one of their places, or on its name.
      const rest = s.marks.filter((m) => m.dim && !roundOf({ x: m.x, y: m.y, r: m.d / 2 }).some((b) => words.some((w) => cross(b, w)))), others = names(rest, s.ships.filter((q) => !q.kept))
      s.marks = s.marks.filter((m) => !m.dim || (rest.includes(m) && m.side !== 'none')); s.ships = s.ships.map((q) => [...mine, ...others].find((x) => x.id === q.id)!)
    } else s.ships = names(s.marks, s.ships)
    // With no room to say which ship it is, a line on its own means nothing, unless its own page is open or it's how the person whose page is open came.
    s.ships = s.ships.filter((q) => !q.unsaid || q.kept)
    // Beside a page, a picture with no room for its name doesn't say where it is.
    if (s.id === 'crossings') s.marks = s.marks.filter((m) => m.side !== 'none')
    return s
  }

  // ---- moving: the whole path is worked out up front and handed to the browser, so nothing here runs while it plays.
  const map = useRef<HTMLImageElement>(null), pic = useRef<HTMLImageElement>(null), run = useRef<{ a: Cam; b: Cam; began: number; plays: Animation[] } | null>(null), was = useRef<{ key: string; cam: Cam; W: number; H: number } | null>(null)
  const [held, setHeld] = useState<{ id: string; l: Close; k: number } | null>(null), [ready, setReady] = useState(''), cam = scene?.cam
  const nearNow = near && cam ? { id: area!.id, l: near, k: cam.k } : null, shown = nearNow ?? held
  const put = (l: Land, k: number, c: Cam) => `translate(${(c.x + l.x * c.k).toFixed(2)}px,${(c.y + l.y * c.k).toFixed(2)}px) scale(${(c.k / k).toFixed(5)})`
  useLayoutEffect(() => {
    if (!scene || !cam) return
    const old = was.current; was.current = { key: scene.key, cam, W, H }
    if (nearNow) setHeld(nearNow)
    if (!old || old.key === scene.key || old.W !== W || old.H !== H) { if (old && (old.W !== W || old.H !== H)) { run.current?.plays.forEach((p) => p.cancel()); run.current = null; if (!nearNow) setHeld(null) } return }
    const now = performance.now(), r = run.current, ease = (t: number) => 1 - (1 - t) ** 3, from = r ? between(r.a, r.b, ease(Math.min(1, (now - r.began) / LOOK.move))) : old.cam
    r?.plays.forEach((p) => { p.onfinish = null; p.cancel() }); run.current = null
    const done = () => { run.current = null; if (!nearNow) setHeld(null) }
    // From one close place to another there's nothing to see on the way, so the new one just comes up.
    if (still || (nearNow && held && held.id !== nearNow.id)) return done()
    const steps = Array.from({ length: 31 }, (_, i) => between(from, cam, ease(i / 30))), go = (el: HTMLElement | null, l: Land, k: number) => (el ? [el.animate(steps.map((c) => ({ transform: put(l, k, c) })), { duration: LOOK.move })] : [])
    const plays = [...go(map.current, lands.map, 1), ...(shown ? go(pic.current, shown.l, shown.k) : [])]
    run.current = { a: from, b: cam, began: now, plays }
    if (plays[0]) plays[0].onfinish = done; else done()
  }, [scene?.key, W, H])
  useEffect(() => () => run.current?.plays.forEach((p) => p.cancel()), [])

  // The names that were showing fade as the map starts to move, and the new ones come up where it lands.
  const last = useRef<Scene | null>(null), [gone, setGone] = useState<Scene | null>(null)
  useLayoutEffect(() => { const old = last.current; last.current = scene; if (old && scene && old.key !== scene.key && !still) { setGone(old); const t = setTimeout(() => setGone(null), LOOK.fade); return () => { clearTimeout(t); setGone(null) } } }, [scene?.key])
  useLayoutEffect(() => { last.current = scene })

  const n = age === null ? 0 : places.areas.filter((a) => during(a.stays, age, age + AGE - 1).length).length, nobody = lost.reduce((s, a) => s + a.stays.length, 0), homeK = size ? whole(W, H, lands.map).k : 1
  const look = (m: Mark) => { if (m.kind === 'lead') { const l = lands.close[m.id]; if (l) warm(l, l.w * close(W, H, l, roomIn(W, H)).k) } }
  return (
    <div class={`pl-map${scene?.id === 'all' ? '' : ' is-near'}`} ref={box} role="group" aria-label="Map of the family’s places">
      {scene && cam && <>
        <div class="pl-land" aria-hidden="true">
          <img ref={map} class={shown && nearNow && ready === shown.id ? 'is-behind' : ''} alt="" sizes={`${Math.round(lands.map.w * homeK)}px`} srcset={srcs(lands.map)} src={lands.map.sizes[0].src} onError={onGone} fetchpriority="high" decoding="async" draggable={false} style={{ width: `${lands.map.w}px`, height: `${lands.map.h}px`, transform: put(lands.map, 1, cam) }} />
          {shown && <img key={shown.id} ref={pic} class={`pl-near${ready === shown.id ? ' is-ready' : ''}`} alt="" sizes={`${Math.round(shown.l.w * shown.k)}px`} srcset={srcs(shown.l)} decoding="async" draggable={false} onLoad={(e) => { const done = () => setReady(shown.id); e.currentTarget.decode().then(done, done) /* unpacked before it shows, so the move never waits for it */ }} style={{ '--soft': `${SOFT * 100}%`, width: `${shown.l.w * shown.k}px`, height: `${shown.l.h * shown.k}px`, transform: put(shown.l, shown.k, cam) } as CSSProperties} />}
        </div>
        <Marks key={scene.key} s={scene} chosen={part && `${open}/${part}`} onPlace={onPlace} look={look} still={still} end={W - Math.max(right, looking, scene.id === 'all' ? YEARS : side)} />
        {gone && gone.key !== scene.key && <Marks key={`${gone.key}-gone`} s={gone} chosen={null} onPlace={onPlace} look={look} still end={W} leaving />}
      </>}
      {!open && ages.length > 1 && <fieldset class="pl-ages dw-years dw-glass"><legend>Years</legend>
        {[...ages, null].map((y) => <label key={y ?? 'all'}><input type="radio" name="pl-age" checked={age === y} onChange={() => setAge(y)} aria-label={y === null ? 'All Years' : `${y} to ${y + AGE - 1}`} /><span class="dw-years-one">{y ?? 'All'}</span></label>)}
      </fieldset>}
      <p class="pl-quiet" role="status">{age === null || open ? '' : `${n} ${n === 1 ? 'place' : 'places'}, ${age} to ${age + AGE - 1}`}</p>
      {!open && age === null && nobody > 0 && <button class="pl-lost" style={lift ? { bottom: 'var(--edge-of-bar)' } : undefined} data-place="somewhere" onClick={() => onPlace(['somewhere'])}><span class="dw-link">{cantPlace(nobody)}</span></button>}
    </div>
  )
}

function Marks({ s, chosen, onPlace, look, still, end, leaving }: { s: Scene; /** where the map's own room stops at the right */ end: number; chosen: string | null; still: boolean; leaving?: boolean; onPlace(p: string[]): void; look(m: Mark): void }) {
  // When the years change, each circle grows or shrinks to its new size from the one it had.
  const box = useRef<HTMLDivElement>(null), sizes = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const was = sizes.current; sizes.current = new Map(s.marks.map((m) => [m.id, m.d])); if (still || leaving || !was.size) return
    for (const m of s.marks) { if (m.kind !== 'lead') continue; const d = was.get(m.id), el = box.current?.querySelector<HTMLElement>(`[data-mark="${CSS.escape(m.id)}"] > .pl-round`); if (el && d !== m.d) el.animate(d ? { scale: [`${d / m.d}`, '1'] } : { scale: ['.6', '1'], opacity: [0, 1] }, { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' }) }
  })
  // A place that waits shows while a mouse is right by it. The nearest one wins, so two close together can both be found, and a dot that's already there keeps its own middle.
  const [found, setFound] = useState<string | null>(null)
  const point = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, far = (m: Mark) => Math.hypot(m.x - x, m.y - y), on = (e.target as Element).closest<HTMLElement>('button')
    const near = s.marks.filter((m) => m.kind !== 'lead' && m.kind !== 'far').sort((a, b) => far(a) - far(b))[0]
    setFound(near?.side === 'under' && far(near) <= (on && on.dataset.mark !== near.id ? LOOK.over : LOOK.found) ? near.id : null)
  }
  const left = (m: Mark) => m.x + m.d / 2 + GAP + m.w > end - 8
  const sideOf = (m: Mark): Side => (m.id !== found ? m.side : left(m) ? 'l' : 'r')
  return (
    <div class={`pl-marks${leaving ? ' is-leaving' : ''}`} ref={box} inert={leaving || undefined} onPointerMove={point} onPointerLeave={() => setFound(null)}>
      {s.ships.length > 0 && <svg class="pl-ways" aria-hidden="true">{s.ships.map((r) => <g key={r.id} mask={r.fade ? `url(#pl-fade-${r.id})` : undefined} class={r.dim ? 'is-dim' : undefined}>
        {r.fade && <defs><linearGradient id={`pl-way-${r.id}`} gradientUnits="userSpaceOnUse" x1={r.fade[0][0]} y1={r.fade[0][1]} x2={r.fade[1][0]} y2={r.fade[1][1]}><stop offset="0" stop-color="white" /><stop offset="1" stop-color="white" stop-opacity="0" /></linearGradient><mask id={`pl-fade-${r.id}`} maskUnits="userSpaceOnUse" x="-4000" y="-4000" width="9000" height="9000"><rect x="-4000" y="-4000" width="9000" height="9000" fill={`url(#pl-way-${r.id})`} /></mask></defs>}
        <path class="pl-way-edge" d={r.d} /><path d={r.d} />{r.landed && <circle cx={r.to[0]} cy={r.to[1]} r="4.8" />}
      </g>)}</svg>}
      {s.marks.map((m) => (
        <button key={m.id} class={`pl-mark is-${m.kind}${m.dim ? ' is-dim' : ''}${m.id === found ? ' is-found' : ''}`} data-mark={m.id} data-place={m.path.join('/')} data-side={sideOf(m)} data-left={left(m) || undefined} aria-label={m.say} aria-current={chosen === m.id || undefined} style={{ transform: `translate(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px)`, '--r': `${(m.d / 2).toFixed(1)}px`, '--gap': `${GAP}px`, '--lean': `${m.lean ?? 0}px`, '--px': `${m.px}px` } as CSSProperties}
          onPointerEnter={() => look(m)} onFocus={() => look(m)} onClick={() => onPlace(m.path)}>
          {m.look ? <Circle name={m.name.join(' ')} look={m.look} round={m.round} d={m.d} /> : <i />}
          <span class="pl-name">{m.name.map((t, i) => <b key={i}>{t}</b>)}{m.count && <small>{m.count}</small>}</span>
        </button>
      ))}
      {s.ships.filter((r) => !r.unsaid).map((r) => <p key={r.id} class={`pl-ship${r.dim ? ' is-dim' : ''}`} style={{ transform: `translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px) rotate(${r.turn.toFixed(1)}deg) translate(-50%, calc(${r.dy - 12}px - 1rem))` }}>{r.on.map((v, i) => { const to = `crossings/${v.id}`, last = i === r.on.length - 1; return <span key={v.id}>{i > 0 && ' and '}<button data-place={to} aria-label={`${v.ship}, ${v.year}, a crossing`} aria-current={chosen === to || undefined} onClick={() => onPlace(['crossings', v.id])}><span>{v.ship}{last && `, ${v.year}`}</span></button></span> })}</p>)}
    </div>
  )
}
