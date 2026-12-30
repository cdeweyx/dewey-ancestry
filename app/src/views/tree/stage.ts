// Draws a scene, and moves it. The lines are on a canvas. Every person is a real button over it, so a keyboard, a screen reader and a finger all find the same thing.
// Where somebody goes is the layout's business. This only gets them there, from wherever they are and at whatever speed they already have.
import { Pace, resist } from '../../motion.ts'
import { nameBox, onScreen, pressBox, type Box } from './box.ts'
import { cardSpot, redOf, sliceAt } from './card.ts'
import { pieceAt, type FanScene } from './fan.ts'
import { drawFan } from './fan-paint.ts'
import { besides, leads, parted, route, shape, spotOf, strokes, wayDown, type Leg, type Pt, type Spot } from './lines.ts'
import { look, nameSize } from './look.ts'
import type { Link, Node, Over, Scene } from './scene.ts'
import { fanBeside, fanPath, slideFor } from './slide.ts'
import { Spring, tick, type Feel, type Tick } from './spring.ts'

export interface Hooks {
  press(n: Node): void
  over(o: Over): void
  /** what a screen reader says */
  say(n: Node): string
  sayOver(o: Over): string
  /** a mouse is over somebody's piece of the fan, or somebody in it has the focus */
  point(n: Node | null): void
  /** nowhere in particular was pressed */
  empty(): void
  /** their picture in every size there is, smallest first */
  face(n: Node): { src: string; w: number }[] | null
}
export interface Show {
  /** Initial magnification of the desktop tree for larger text. */
  text?: number
  /** whose line down to Conor is lit */
  picked: string | null
  /** A page, as distinct from pointing at the fan or searching. */
  page?: boolean
  /** what an open page covers */
  inset: { right: number; bottom: number }
  /** the drawing is as tall as it needs to be and the page scrolls, instead of standing in the window */
  scrolls?: boolean
  /** and where its left edge is then: beside an open page it's narrower than the screen */
  x?: number
  /** who a search is looking for: they stay bright and the rest fade back */
  lit?: ReadonlySet<string> | null
  /** a finger slides over the fan to find people, instead of moving it */
  slide?: ((n: Node | null) => void) | null
  /** the piece the card is about */
  dot?: string | null
  /** no way there: it's just there, like after a resize */
  cut?: boolean
}
const F = ['x', 'y', 'up', 'side', 'reach', 'foot', 'r'] as const
type Field = (typeof F)[number]
interface Body extends Spot {
  node: Node; r: number; to: Record<Field, number>; v: Record<Field, number>
  a: Spring; leaving: boolean; /** how far they've faded out from under an open page, or near the controls */ cut: Spring; /** and whether a line to them would stop short of the page */ short: boolean
  /** how many times bigger the picture is laid out than it's drawn at rest, so its thin gold rim is right when it's close */ big: number; pics: { src: string; w: number }[]; pic: string
  el: HTMLButtonElement | null; face: HTMLElement | null; words: HTMLElement | null; said: string; shown: string
}
interface Line { link: Link; a: Spring; pale: Spring; leaving: boolean }
interface Way { legs: Leg[]; run: Spring }

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const RED = rgb(look.red), WALL = rgb(look.wall), GRAY = rgb(look.line), GOLD = rgb(look.dot), RIM = rgb(look.rim)
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const css = (c: number[], a = 1) => `rgb(${c[0] | 0} ${c[1] | 0} ${c[2] | 0} / ${a.toFixed(3)})`
const at = (body: Body, f: Field, x: number) => { body[f] = body.to[f] = x; body.v[f] = 0 }
const tag = (name: string, cls: string, text?: string) => { const e = document.createElement(name); e.className = cls; if (text) e.textContent = text; return e }

export class Stage {
  private canvas = document.createElement('canvas')
  private layer = tag('div', 'tree-layer')
  /** Everybody the fan has no room to name. Nothing is drawn for them: they're here for a keyboard and a screen reader, and come once the fan is still. */
  private quiet = tag('div', 'tree-layer')
  private unnamed = new Map<string, HTMLButtonElement>()
  private lost: string | null = null
  private ctx = this.canvas.getContext('2d')
  private bodies = new Map<string, Body>()
  private lines = new Map<string, Line>()
  private ways: Way[] = []
  private dim = new Spring(0); private seek = new Spring(0); private wanted = new Set<string>(); private soft = new Spring(0); private fan = new Spring(0)
  private cam = { x: new Spring(0), y: new Spring(0), z: new Spring(1) }
  private home = { x: 0, y: 0, z: 1 }
  private hot = new Map<string, Spring>()
  private overs = new Map<string, HTMLButtonElement>()
  private scene: Scene | null = null
  private was = 0; private asleep = true; private frame = 0
  private opts: Show = { picked: null, inset: { right: 0, bottom: 0 } }
  private onWay = new Set<string>()
  private gone = new AbortController()
  still = false
  /** they've all arrived before, so nobody makes an entrance */
  quick = false
  /** where words are gone at the top, and the bar's top edge from the bottom */
  ends = { top: 80, foot: 80 }
  /** the longest any frame took, for the speed tests */
  frames: number[] | null = null

  private host: HTMLElement; private hooks: Hooks
  constructor(host: HTMLElement, hooks: Hooks) {
    this.host = host; this.hooks = hooks
    this.canvas.className = 'tree-lines'; this.canvas.setAttribute('aria-hidden', 'true')
    host.append(this.canvas, this.layer, this.quiet)
    const on = { signal: this.gone.signal }
    // A lost drawing comes back by itself. The names and faces were never part of it, so the family can still be opened meanwhile.
    this.canvas.addEventListener('contextlost', () => { this.ctx = null }, on)
    this.canvas.addEventListener('contextrestored', () => { this.ctx = this.canvas.getContext('2d'); this.wake() }, on)
    this.listen(on)
  }
  destroy() { this.gone.abort(); cancelAnimationFrame(this.frame); this.asleep = true; this.host.replaceChildren(); this.bodies.clear(); this.canvas.width = this.canvas.height = 0 }

  // ---- a new scene
  show(scene: Scene, opts: Show) {
    const first = !this.scene, before = this.scene, cut = !!opts.cut || this.still, bodies = this.bodies
    if (scene.mode !== 'fan' || opts.cut) this.beforePage = null
    else if (opts.page && !this.opts.page && before?.mode === 'fan' && !this.opts.inset.right) this.beforePage = { x: this.cam.x.to, y: this.cam.y.to, z: this.cam.z.to }
    this.scene = scene; this.opts = opts
    // A page that scrolls is measured from its foot, where Conor is. When it grows, everybody on it moves down by that much and the page is scrolled as far, so nobody seems to move.
    const grew = before && opts.scrolls && before.mode === scene.mode ? scene.height - before.height : 0
    if (grew) for (const b of bodies.values()) { b.y += grew; b.to.y += grew }
    const now = new Map(scene.nodes.map((n) => [n.key, n]))
    /** How far somebody still has to go. New people start as far off as whoever they come from, so a branch travels as one piece. */
    const off = new Map<string, { x: number; y: number; vx: number; vy: number }>()
    for (const [k, n] of now) { const b = bodies.get(k); if (b && !(b.leaving && b.a.x < 0.05)) off.set(k, { x: b.x - n.x, y: b.y - n.y, vx: b.v.x, vy: b.v.y }) }
    const shared = off.get(scene.focus) ?? (before && off.get(before.focus)) ?? [...off.values()][0] ?? { x: 0, y: 0, vx: 0, vy: 0 }
    const offOf = (n: Node): { x: number; y: number; vx: number; vy: number } => { for (let k: string | null = n.out, i = 0; k && i < 40; i++) { const o = off.get(k); if (o) return o; k = now.get(k)?.out ?? null } return shared }
    for (const n of scene.nodes) {
      let b = bodies.get(n.key); const s = shape(n), fresh = !off.has(n.key)
      if (!b) { b = { ...spotOf(n), node: n, to: { x: 0, y: 0, ...s, r: n.r }, v: { x: 0, y: 0, up: 0, side: 0, reach: 0, foot: 0, r: 0 }, r: n.r, a: new Spring(0), cut: new Spring(0), short: false, big: 1, pics: [], pic: '', leaving: false, el: null, face: null, words: null, said: '', shown: '' }; bodies.set(n.key, b) }
      if (fresh) { const o = offOf(n); at(b, 'x', n.x + o.x); at(b, 'y', n.y + o.y); b.v.x = o.vx; b.v.y = o.vy; for (const f of ['up', 'side', 'reach', 'foot'] as const) at(b, f, s[f]); at(b, 'r', n.r) }
      b.node = n; b.leaving = false; b.a.to = 1
      b.to.x = n.x; b.to.y = n.y; b.to.up = s.up; b.to.side = s.side; b.to.reach = s.reach; b.to.foot = s.foot; b.to.r = n.r
      if (cut || first) { for (const f of F) at(b, f, b.to[f]); if (!first) b.a.set(1) }
    }
    for (const [k, b] of bodies) if (!now.has(k)) {
      if (cut) { this.drop(b); continue }
      if (b.leaving) continue
      // Whoever isn't in the next drawing goes along with whoever they came from, and fades
      let o = shared; for (let j = b.node.out, i = 0; j && i < 40; i++) { const x = off.get(j); if (x) { o = x; break } j = bodies.get(j)?.node.out ?? null }
      b.leaving = true; b.a.to = 0; b.to.x = b.x - o.x; b.to.y = b.y - o.y
    }

    const base = scene.nodes.find((n) => n.key === scene.focus)?.slot?.back ?? 0, links = new Map(scene.links.map((l) => [l.key, l]))
    const pale = (l: Link) => ('back' in l ? Math.min(0.7, Math.max(0, (l.back - base - 1) * 0.055)) : 0)
    for (const [k, l] of links) { const x = this.lines.get(k); if (x) { x.link = l; x.leaving = false; x.a.to = 1; x.pale.to = pale(l) } else this.lines.set(k, { link: l, a: new Spring(first ? 1 : 0), pale: new Spring(pale(l)), leaving: false }); this.lines.get(k)!.a.to = 1 }
    for (const [k, x] of this.lines) if (!links.has(k)) { x.leaving = true; x.a.to = 0 }
    if (cut) for (const [k, x] of this.lines) { if (x.leaving) this.lines.delete(k); else { x.a.set(1); x.pale.set(x.pale.to) } }

    // ---- whose line is lit
    const from = opts.picked && (scene.nodes.find((n) => n.id === opts.picked && n.label && n.key !== scene.focus) ?? scene.nodes.find((n) => n.id === opts.picked && n.label))?.key, end = scene.nodes.find((n) => n.slot?.back === 0)?.key
    const legs = from && end ? wayDown(scene.links, from, end) : []
    this.onWay = new Set(from ? [from, ...legs.map((l) => l.to)] : [])
    if (scene.mode === 'fan') for (let q = scene.nodes.find((n) => n.id === opts.picked)?.slot; q; q = q.child ?? undefined) this.onWay.add(q.key)
    const key = (w: Way) => w.legs[0]?.from
    for (const w of this.ways) if (!legs.length || key(w) !== legs[0].from) w.run.to = 0
    const same = legs.length && this.ways.find((w) => key(w) === legs[0].from)
    if (same) { same.legs = legs; same.run.to = 1 } else if (legs.length) { const run = new Spring(0); run.to = 1; this.ways.push({ legs, run }) }
    const lit = !!from && scene.mode === 'tree', picked = scene.mode === 'fan' && this.onWay.size > 0
    // Somebody a search finds up in the bare branches lights the way to them
    this.wanted = new Set(); if (opts.lit) for (const n of scene.nodes) if (n.id && opts.lit.has(n.id)) for (let q: Node | undefined = n; q && !this.wanted.has(q.key); q = q.kind === 'twig' && q.out ? now.get(q.out) : undefined) this.wanted.add(q.key)
    this.seek.to = opts.lit ? 1 : 0
    this.dim.to = lit || picked ? 1 : 0; this.soft.to = (lit && base > 0) || picked ? 1 : 0; this.fan.to = scene.mode === 'fan' ? 1 : 0
    if (cut) { this.seek.set(this.seek.to); this.dim.set(this.dim.to); this.soft.set(this.soft.to); this.fan.set(this.fan.to); this.ways = this.ways.filter((w) => w.run.to); for (const w of this.ways) w.run.set(1) }

    if (scene.mode !== 'fan') this.clear()
    this.size()
    if (grew) this.scroller()?.scrollBy({ top: grew, behavior: 'instant' })
    this.aim(cut || first)
    if (opts.text && opts.text > 1) {
      // Use the usual camera so keys, a wheel and a drag can reach the entire drawing.
      const n = scene.nodes.find((n) => n.id === opts.picked && n.label) ?? scene.nodes.find((n) => n.key === scene.focus)!
      this.closer(opts.text, { x: n.x * this.home.z + this.home.x, y: this.host.clientHeight }, cut || first)
    }
    this.people(first && !this.quick); this.fit()
    // with less motion nobody travels, so the next drawing fades in where the last one was
    if (this.still && before && before !== scene) this.host.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
    this.wake()
  }

  /** Whoever the open page's edge cuts through, or covers, fades out, and so does whoever the left of the screen would cut. Closer, so does anybody who'd come too near the controls: name and picture together, never a part of them. Every picture gets the file and the size it's really seen at. */
  private fit() {
    const c = this.cam, z = c.z.to, at = { x: c.x.to, y: c.y.to, z }, end = this.opts.inset.right ? this.host.clientWidth - this.opts.inset.right : Infinity, big = z > 2.4 ? 4 : z > 1.2 ? 2 : 1, near = this.zoomed && !this.opts.scrolls && !this.opts.slide, foot = this.host.clientHeight - this.ends.foot - look.offBar
    for (const b of this.bodies.values()) {
      if (!b.el || b.leaving) continue
      const { name, pic } = onScreen(b.node, at), under = end < Infinity && Math.max(name?.x1 ?? 0, pic?.x1 ?? 0) > end, left = end < Infinity && [name, pic].some((q) => q && q.x0 < 4) && [name, pic].some((q) => q && q.x1 > 0), past = under || left, off = near && [name, pic].some((q) => q && (q.y0 < this.ends.top || q.y1 > foot)); if (past) b.short = under ? (b.node.x - shape(b.node).side) * z + at.x < end : (b.node.x + shape(b.node).side) * z + at.x > 0; else if (off) b.short = false
      b.cut.to = past || off ? 1 : 0; if (!this.opts.scrolls) b.el.classList.toggle('is-waiting', off); if (b.a.x < 0.02) b.cut.set(b.cut.to); if (b.el.inert !== past) b.el.inert = past
      if (!b.face) continue
      const d = 2 * Math.round(b.node.r) * big; if (b.face.dataset.d !== `${d}`) { b.face.dataset.d = `${d}`; b.face.style.setProperty('--d', `${d}px`); b.big = big; this.place(b) }
      const need = 2 * b.node.r * z * Math.min(3, devicePixelRatio || 1) * 0.98, file = (b.pics.find((p) => p.w >= need) ?? b.pics.at(-1))?.src; if (file && file !== b.pic) { b.pic = file; (b.face.firstElementChild as HTMLImageElement).src = file }
    }
    for (const [k, el] of this.overs) { const o = this.scene!.over.find((q) => q.root === k); if (o) el.inert = o.x0 * z + at.x > end - 24 || this.bodies.get(k)?.cut.to === 1 }
  }

  /** On a phone, whoever the top fade would cut in half waits until the page has moved a little. `up` is how far they've come in. */
  private waits: ReadonlySet<string> = new Set(); private up = 1
  wait(who: ReadonlySet<string>, up: number) {
    if (who === this.waits && up === this.up) return
    this.waits = who; this.up = up; const off = (k: string) => who.has(k) && up < 0.5
    for (const b of this.bodies.values()) b.el?.classList.toggle('is-waiting', off(b.key))
    for (const [k, el] of this.overs) el.classList.toggle('is-waiting', off(k))
    this.wake()
  }
  private shown(k: string) { return this.waits.has(k) ? this.up : 1 }

  private scroller() { return this.host.closest<HTMLElement>('.view-in') }
  // The inset arrives after the selection. Save the camera before either changes.
  private beforePage: { x: number; y: number; z: number } | null = null
  private besidePage: ReturnType<typeof fanBeside> | null = null
  /** Where the drawing rests: as it is, or slid over until everybody on the lit line is clear of the open page. */
  private aim(cut: boolean) {
    const s = this.scene!, { inset } = this.opts, w = this.host.clientWidth, z = this.opts.scrolls ? 1 : Math.min(1, w / s.width, this.host.clientHeight / s.height); let x = this.opts.scrolls ? this.opts.x ?? 0 : !this.opts.slide ? (w - s.width * z) / 2 : w > s.width + 1 ? look.clearOfName : 0 // sideways, the phone's wheel stands between the site's name and the card
    const way = this.onWay.size ? this.onWay : this.wanted
    if (inset.right && !this.opts.scrolls && way.size) x = slideFor(s, { way, picked: this.opts.picked }, x, w - inset.right, z)
    const c = this.cam, beside = inset.right > 0, turned = beside !== this.beside
    const current = { x: c.x.to, y: c.y.to, z: c.z.to }
    const page = s.mode === 'fan' && this.opts.page
    this.home = { x, y: 0, z }
    this.besidePage = null
    let to = this.home
    if (page && beside && this.onWay.size) {
      const room = { x0: this.opts.x ?? 0, x1: w - inset.right, y0: this.ends.top, y1: this.host.clientHeight - this.ends.foot }
      this.besidePage = fanBeside(fanPath(s as FanScene, this.onWay), room)
      // Sliding left can put a wheel label under the site title. Use any
      // spare height below the path before giving up that label.
      if (this.opts.slide) for (const n of s.nodes) {
        if (n.label?.lines.length && n.from <= 1) this.home.y = Math.max(this.home.y, room.y0 - nameBox(n).y0 * z)
      }
      this.home = this.besidePage.fit(this.home)
      to = !this.opts.cut && current.z > z * 1.02 ? this.besidePage.fit(current) : this.home
    } else if (!page && this.beforePage) {
      to = this.beforePage; this.beforePage = null
    } else if (s.mode === 'fan' && current.z > z * 1.02 && !this.opts.cut && (page || (!cut && !this.hidden()))) return
    if (turned) { this.beside = beside; this.pull = beside ? look.move.open : look.move.shut } else if (c.x.to !== to.x) this.pull = look.move.slide
    for (const k of ['x', 'y', 'z'] as const) {
      if (cut) c[k].set(to[k])
      else { if (turned) c[k].v = (to[k] - c[k].x) * (beside ? look.move.push[0] : look.move.push[1]); c[k].to = to[k] }
    }
  }

  /** How the drawing slides: as fast as the page it's making room for, or in its own time. */
  private pull: Feel = look.move.slide; private beside = false
  /** Whether whoever was just pressed or found is out of sight, or behind the open page. */
  private seen: string | null = null
  private hidden() {
    const id = this.opts.picked; if (id === this.seen) return false; this.seen = id; if (!id) return false
    const n = this.scene!.nodes.find((q) => q.id === id), c = this.cam; if (!n) return false
    const x = n.x * c.z.to + c.x.to, y = n.y * c.z.to + c.y.to; return x < 40 || x > this.host.clientWidth - this.opts.inset.right - 40 || y < 90 || y > this.host.clientHeight - 90
  }

  // ---- people
  private people(arrive: boolean) {
    const s = this.scene!, z = this.cam.z.to, order: HTMLElement[] = [], focused = document.activeElement
    const list = s.nodes.filter((n) => n.label && n.from <= Math.max(1, z) * 1.001 && this.near(n)).sort((a, b) => this.rank(a) - this.rank(b) || a.x - b.x)
    const keep = new Set(list.map((n) => n.key)); let i = 0
    for (const [, b] of this.bodies) if (b.el && !keep.has(b.key) && !b.leaving) { if (b.el === focused) this.lost = b.key; b.el.remove(); b.el = b.face = b.words = null; b.shown = '' }
    for (const n of list) { const b = this.bodies.get(n.key)!; this.dress(b, arrive && !this.still ? i++ : -1); order.push(b.el!); const o = s.over.find((q) => q.root === n.key); if (o) order.push(this.dressOver(o)) }
    for (const [k, el] of this.overs) if (!s.over.some((o) => o.root === k)) { el.remove(); this.overs.delete(k) }
    let next = this.layer.firstElementChild
    for (const el of order) { while (next && !order.includes(next as HTMLElement)) next = next.nextElementSibling; if (el === next) next = next.nextElementSibling; else this.layer.insertBefore(el, next) }
    if (focused instanceof HTMLElement && focused !== document.activeElement && this.layer.contains(focused)) focused.focus({ preventScroll: true })
  }
  /** Conor first, then up a row at a time. Moved up, whoever it's moved to, their parents, and so on, then the way down. */
  private rank(n: Node) { const s = this.scene!, base = this.bodies.get(s.focus)!.node; if (s.mode === 'fan') return (n.slot?.back ?? 0.5) * 10; if (n === base) return -1; const up = Math.round((base.y - n.y) / 40) * 40; return n.label!.at === 'right' ? 5000 + n.y : up < 0 ? 2000 - up : up }
  private near(n: Node) { if (this.scene!.mode !== 'fan' || !this.zoomed) return true; const z = this.cam.z.to, x = n.x * z + this.cam.x.to, y = n.y * z + this.cam.y.to, w = this.host.clientWidth, h = this.host.clientHeight; return x > -w * 0.3 && x < w * 1.3 && y > -h * 0.3 && y < h * 1.3 }

  private dress(b: Body, nth: number) {
    const n = b.node, l = n.label!, sign = JSON.stringify([l, n.kind, Math.round(n.r * 2)])
    if (b.leaving && b.el) b.el.inert = false
    if (!b.el) { b.el = tag('button', 'tree-p') as HTMLButtonElement; b.el.type = 'button'; b.el.dataset.key = b.key }
    const say = this.hooks.say(n); if (say !== b.said) b.el.setAttribute('aria-label', (b.said = say))
    b.el.classList.toggle('is-lit', this.onWay.has(b.key)); b.el.classList.toggle('is-picked', !!n.id && n.id === this.opts.picked)
    if (sign === b.shown) return
    const fresh = !b.shown; b.shown = sign
    const box = pressBox(n), el = b.el, ox = Math.round(n.x - box.x0), oy = Math.round(n.y - box.y0) // whole numbers, so the rim is as thick on every side
    el.style.cssText = `left:${-ox}px;top:${-oy}px;width:${(box.x1 - box.x0).toFixed(1)}px;height:${(box.y1 - box.y0).toFixed(1)}px;--ox:${ox}px;--oy:${oy}px`
    // the picture stays the same picture, whatever size it's going to
    if (n.kind === 'face') {
      const pic = n.id && this.hooks.face(n)
      if (!b.face && pic) { b.face = tag('span', 'dw-round tree-face'); const img = tag('img', '') as HTMLImageElement; img.alt = ''; img.draggable = false; img.decoding = 'async'; b.pics = pic; b.pic = ''; this.mind(img, b); b.face.append(img); el.prepend(b.face) }
      b.face?.classList.toggle('is-small', n.r < 25)
    } else if (b.face) { const f = b.face; b.face = null; f.classList.add('is-going'); setTimeout(() => f.remove(), 220) }
    // the words change over in place
    const old = b.words, w = (b.words = tag('span', `tree-words at-${l.at}${l.face === 'plain' ? ' is-plain' : ''}${l.link ? ' is-link' : ''}`))
    const nb = nameBox(n); w.style.cssText = `--s:${l.size}px;--w:${(l.w + 1).toFixed(1)}px;--dy:${(l.at === 'right' ? 0 : l.at === 'piece' ? l.dy! : nb.y0 - n.y).toFixed(1)}px;--dx:${(l.at === 'piece' ? l.dx! : l.at === 'right' ? n.r + look.besideDot : 0).toFixed(1)}px${l.turn ? `;--turn:${l.turn.toFixed(4)}rad` : ''}${l.at === 'piece' && n.r ? `;--hang:${(look.fanGap + l.h / 2).toFixed(1)}px` : ''}`
    for (const t of l.lines) w.append(tag('span', 'tree-line', t))
    if (l.sub) w.append(tag('small', 'tree-sub', l.sub))
    if (l.then) w.append(tag('small', 'tree-then', l.then))
    el.append(w)
    if (nth >= 0) { el.classList.add('is-arriving'); el.style.setProperty('--wait', `${Math.round(Math.min(nth * look.move.each, 0.9) * 1000)}ms`) } else if (!fresh) { el.classList.remove('is-arriving'); w.classList.add('is-new'); old?.classList.add('is-going'); if (old) setTimeout(() => old.remove(), 220) }
    if (nth < 0 && old && fresh) old.remove()
  }
  private fill() {
    const s = this.scene; if (s?.mode !== 'fan') return
    const list = s.nodes.filter((n) => n.wedge && n.slot).sort((a, b) => a.slot!.back - b.slot!.back || a.wedge!.a0 - b.wedge!.a0)
    for (const n of list) {
      const named = this.bodies.get(n.key)?.el; let el = this.unnamed.get(n.key)
      if (named) { if (el) { if (el === document.activeElement) named.focus({ preventScroll: true }); el.remove(); this.unnamed.delete(n.key) } if (this.lost === n.key) this.lost = null; continue }
      if (!el) { el = tag('button', 'tree-quiet') as HTMLButtonElement; el.type = 'button'; el.tabIndex = -1; el.dataset.key = n.key; el.setAttribute('aria-label', this.hooks.say(n)); this.unnamed.set(n.key, el); this.quiet.append(el) }
      const { a0, a1, r0, r1 } = n.wedge!, a = (a0 + a1) / 2, m = (r0 + r1) / 2, at = `${((s as FanScene).cx - Math.cos(a) * m).toFixed(1)}px,${((s as FanScene).cy - Math.sin(a) * m).toFixed(1)}px`; if (el.dataset.at !== at) { el.dataset.at = at; el.style.transform = `translate(${at})` }
      if (this.lost === n.key) { this.lost = null; el.focus({ preventScroll: true }) }
    }
  }
  private clear() { for (const el of this.unnamed.values()) el.remove(); this.unnamed.clear() }
  /** A picture that doesn't come is asked for twice more. After that it's a name with no picture, and still opens. */
  private mind(img: HTMLImageElement, b: Body) {
    let tries = 0, good = ''
    img.onload = () => { good = img.src; tries = 0; img.parentElement?.classList.remove('is-lost') }
    img.onerror = () => {
      if (!img.isConnected) return
      if (++tries > 2) {
        if (good && good !== img.src) img.src = good
        else img.parentElement?.classList.add('is-lost')
        return
      }
      setTimeout(() => { if (img.isConnected && !img.naturalWidth) img.src = b.pic }, 800 * tries)
    }
  }

  private dressOver(o: Over) {
    let el = this.overs.get(o.root); if (!el) { el = tag('button', 'tree-over') as HTMLButtonElement; el.type = 'button'; this.overs.set(o.root, el) }
    el.dataset.root = o.root; el.setAttribute('aria-label', this.hooks.sayOver(o))
    el.style.cssText = `left:${o.x0.toFixed(1)}px;top:${o.y0.toFixed(1)}px;width:${(o.x1 - o.x0).toFixed(1)}px;height:${(o.y1 - o.y0).toFixed(1)}px`
    return el
  }
  private drop(b: Body) { b.el?.remove(); this.bodies.delete(b.key) }
  /** Points at a branch and the name it belongs to, together. */
  private warm(root: string | null) {
    for (const [k, s] of this.hot) s.to = k === root ? 1 : 0
    if (root && !this.hot.has(root)) { const s = new Spring(0); s.to = 1; this.hot.set(root, s) }
    this.wake()
  }

  // ---- one frame at a time, and none at all when nothing moves
  private wake() { if (!this.asleep) return; this.asleep = false; this.was = 0; this.frame = requestAnimationFrame(this.turn) }
  private turn = (now: number) => {
    if (this.frames && this.was) this.frames.push(now - this.was)
    const t = this.was ? Math.min(0.05, (now - this.was) / 1000) : 1 / 120; this.was = now
    const m = look.move, go = tick(m.go, t), fade = tick(m.fade, t), hot = tick(m.hot, t), slide = tick(this.pull, t)
    let busy = false
    for (const b of this.bodies.values()) {
      const moved = this.step(b, go), faded = b.a.step(fade), cut = b.cut.step(hot); if (moved || faded || cut) busy = true
      if (b.leaving && b.a.x < 0.01) { this.drop(b); continue }
      if (b.el) this.place(b)
    }
    for (const [k, l] of this.lines) { if (l.a.step(fade)) busy = true; if (l.pale.step(go)) busy = true; if (l.leaving && l.a.x < 0.01) this.lines.delete(k) }
    const run = tick(m.run, t); for (const w of this.ways) if (w.run.step(run)) busy = true
    this.ways = this.ways.filter((w) => w.run.to || w.run.x > 0.005)
    for (const s of [this.dim, this.soft, this.seek]) if (s.step(fade)) busy = true
    if (this.fan.step(go)) busy = true
    for (const [k, s] of this.hot) { if (s.step(hot)) busy = true; if (!s.to && !s.x) this.hot.delete(k) }
    const c = this.cam; let seen = false
    if (!this.held) for (const s of [c.x, c.y]) if (s.step(slide, 0.05)) { busy = true; seen = true }
    if (!this.held && c.z.step(slide, 0.0005)) { busy = true; seen = true }
    // A different selection, a drag or its momentum can put the path
    // behind the page before the springs settle. Keep each frame in bounds.
    if (this.besidePage) {
      const limit = (s: Spring, lo: number, hi: number) => {
        const v = Math.max(lo, Math.min(hi, s.x))
        if (v !== s.x) { s.x = v; s.v = 0; seen = true }
      }
      limit(c.z, 0, this.besidePage.max)
      const b = this.besidePage.bounds(c.z.x)
      limit(c.x, b.x0, b.x1); limit(c.y, b.y0, b.y1)
    }
    if (seen || this.held || this.dirty) { this.dirty = false; this.layer.style.transform = `translate(${c.x.x.toFixed(2)}px,${c.y.x.toFixed(2)}px) scale(${c.z.x.toFixed(4)})`; this.quiet.style.transform = this.layer.style.transform; this.layer.style.setProperty('--k', (nameSize(1, c.z.x) / Math.max(1, c.z.x)).toFixed(4)); if (this.scene?.mode === 'fan' && !this.opts.slide) this.people(false); this.fit() }
    this.draw(); this.hang()
    if (busy || this.held) this.frame = requestAnimationFrame(this.turn); else { this.asleep = true; this.fill() }
  }
  private step(b: Body, k: Tick) {
    let on = false
    for (const f of F) { const o = b[f] - b.to[f], v = b.v[f]; if (o === 0 && v === 0) continue; const x = o * k.a + v * k.b, w = o * k.c + v * k.d; if (Math.abs(x) < 0.05 && Math.abs(w) < 1) { b[f] = b.to[f]; b.v[f] = 0 } else { b[f] = b.to[f] + x; b.v[f] = w; on = true } }
    return on
  }
  private place(b: Body) {
    const el = b.el!, soft = b.leaving || !this.onWay.has(b.key) ? 1 - (1 - (this.scene?.mode === 'fan' ? look.fadedName : look.dimmed)) * this.soft.x : 1, found = this.wanted.has(b.key) ? 1 : 1 - 0.62 * this.seek.x
    el.style.transform = `translate(${b.x.toFixed(2)}px,${b.y.toFixed(2)}px)`; el.style.setProperty('--a', (b.a.x * soft * found * (1 - b.cut.x) * this.shown(b.key)).toFixed(3))
    if (b.leaving) el.inert = true
    if (b.face) { b.face.style.opacity = this.scene?.mode === 'fan' && !this.onWay.has(b.key) && this.soft.x ? (1 - (1 - look.fadedFace / look.fadedName) * this.soft.x).toFixed(3) : ''; const k = (b.node.r ? b.r / b.node.r : 1) / b.big; b.face.style.transform = Math.abs(k - 1) < 0.002 ? '' : `scale(${k.toFixed(4)})` }
  }

  // ---- the canvas
  private dirty = true
  private size() {
    const s = this.scene!, tall = !!this.opts.scrolls, w = this.host.clientWidth, h = tall ? s.height : this.host.clientHeight, d = Math.min(2, devicePixelRatio || 1)
    this.host.style.height = tall ? `${s.height}px` : ''
    if (this.canvas.width !== Math.round(w * d) || this.canvas.height !== Math.round(h * d)) { this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d); this.canvas.style.width = `${w}px`; this.canvas.style.height = `${h}px` }
    this.dirty = true
  }
  private draw() {
    const g = this.ctx, s = this.scene; if (!g || !s) return
    const d = Math.min(2, devicePixelRatio || 1), c = this.cam, z = c.z.x
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); g.setTransform(d * z, 0, 0, d * z, d * c.x.x, d * c.y.x)
    g.lineCap = 'round'; g.lineJoin = 'round'
    const get = (k: string) => this.bodies.get(k), alpha = (...k: string[]) => Math.min(...k.map((x) => get(x)?.a.x ?? 0)), dim = this.dim.x, treeA = 1 - this.fan.x, there = (k: string) => { const b = get(k); return b?.short ? 1 - b.cut.x : 1 }
    // the red line has come all the way, so nothing goes under it
    const red = new Map(this.ways.flatMap((w) => (w.run.to && w.run.x > 0.98 ? w.legs.map((l) => [l.link.key, l] as const) : [])))
    if (this.fan.x > 0.002 && s.mode === 'fan') {
      // A name can still be visible below 1x on a narrow tablet. Only
      // paint a marker when the stage isn't already showing that name.
      const target = this.opts.dot ? this.bodies.get(this.opts.dot) : null
      const dot = target && !(target.el && target.node.label?.lines.length && !target.cut.to) ? target.key : null
      drawFan(g, s as FanScene, { open: this.fan.x, zoom: z, way: this.onWay, pick: this.dim.x, dot, lit: this.opts.lit ?? null, seek: this.seek.x })
    }
    const near: (() => void)[] = []
    for (const { link: l, a, pale } of this.lines.values()) {
      const on = a.x * treeA; if (on < 0.01) continue
      if (l.is === 'twig') {
        const k = get(l.kid), p = get(l.parent); if (!k || !p) continue
        const heat = this.hot.get(l.root)?.x ?? 0, found = this.wanted.has(l.parent) ? 1 : 1 - 0.6 * this.seek.x, y0 = k.y - k.up, h = (p.y - y0) * look.bend
        g.strokeStyle = css(mix(mix(RED, WALL, pale.x * (1 - heat * 0.7)), GRAY, dim * (1 - heat * 0.5)), on * found * Math.min(k.a.x, p.a.x) * this.shown(l.root) * (1 - (get(l.root)?.cut.x ?? 0))); g.lineWidth = Math.min(look.trunk, look.twig + Math.sqrt(l.many) * 0.22) + heat * 0.5
        g.beginPath(); g.moveTo(k.x, y0); g.bezierCurveTo(k.x, y0 + h, p.x, p.y - h, p.x, p.y); g.stroke(); continue
      }
      const lit = red.get(l.key)
      for (const q of lit ? besides(l, lit.from, lit.to, get) : strokes(l, get)) {
        const mine = l.is === 'spine' || (l.is === 'family' && !!l.line && (q.kid === l.line || (!!q.parent && !!get(q.parent)?.node.slot))), who = l.is === 'family' ? [...(q.kid ? [q.kid, ...l.parents] : l.parents)] : l.is === 'spine' ? [l.from, l.to] : l.parents
        const paint = (pts = q.pts, much = 1) => { g.strokeStyle = css(mine ? mix(mix(RED, WALL, pale.x), GRAY, dim) : GRAY, on * alpha(...who) * (1 - 0.5 * this.seek.x) * much * leads(l, q, there)); g.lineWidth = mine && !(l.is === 'family' && q.parent && l.thin?.includes(q.parent)) ? look.redWidth + (look.lineWidth - look.redWidth) * dim : look.lineWidth; this.path(pts, look.corner); g.stroke() }
        const some = this.up < 1 && l.is === 'family' && l.parents.some((k) => this.waits.has(k)), all = !some ? () => paint() : q.kid && this.waits.has(q.kid) ? () => paint(q.pts, this.up) : () => {
          const { comes, stays, on } = parted(q, l.parents.length === 2)
          if (comes) paint(comes, this.up); if (stays) paint(stays); if (on && l.is === 'family' && q.kid === l.line) paint(on, 1 - this.up)
        }
        if (mine) near.push(all); else all()
      }
    }
    for (const f of near) f()
    for (const w of this.ways) this.lit(w, get, treeA)
    // somebody with no picture on the way down is a dot on the line
    for (const b of this.bodies.values()) if (b.node.kind === 'name' && b.r > 0.4 && b.node.label) {
      const below = b.node.label.at === 'under' // on a phone everybody without a picture is one, in gold
      const a = b.a.x * treeA * this.shown(b.key); g.fillStyle = css(below ? GOLD : RED, a); g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); if (below) { g.strokeStyle = css(RIM, a); g.lineWidth = 1.25; g.stroke() }
    }
  }
  /** The way down to Conor, as far as it's come. */
  private lit(w: Way, get: (k: string) => Body | undefined, a: number) {
    const g = this.ctx!, legs = w.legs.flatMap((l) => { const all = route(l.link, l.from, l.to, get), pts = all && this.shown(l.from) < 1 ? (this.waits.has(l.to) ? null : all.slice(1)) : all; return pts && pts.length > 1 ? [{ pts }] : [] })
    const long = (p: Pt[]) => p.reduce((n, q, i) => n + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0), all = legs.map((l) => long(l.pts)); let left = all.reduce((x, y) => x + y, 0) * w.run.x
    g.strokeStyle = css(RED, a); g.lineWidth = look.markWidth
    legs.forEach((l, i) => {
      if (left <= 0) return
      let pts = l.pts
      if (left < all[i]) { let n = left; pts = [l.pts[0]]; for (let j = 1; j < l.pts.length && n > 0; j++) { const [p, q] = [l.pts[j - 1], l.pts[j]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(1, n / d); pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); n -= d } }
      left -= all[i]; this.path(pts, look.corner); g.stroke()
    })
  }
  /** Straight pieces with small round corners. */
  private path(p: Pt[], r: number) {
    const g = this.ctx!; g.beginPath(); g.moveTo(...p[0])
    for (let i = 1; i < p.length - 1; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], k = Math.min(r, Math.hypot(b[0] - a[0], b[1] - a[1]) / (i === 1 ? 1 : 2), Math.hypot(c[0] - b[0], c[1] - b[1]) / (i === p.length - 2 ? 1 : 2)); if (k < 0.5) g.lineTo(...b); else g.arcTo(...b, ...c, k) }
    g.lineTo(...p[p.length - 1])
  }

  // ---- hands
  private held = 0
  private pointed: string | null = null
  private point(n: Node | null) { const k = n?.slot?.back ? n.key : null; if (k === this.pointed) return; this.pointed = k; this.host.style.cursor = k ? 'pointer' : ''; this.hooks.point(k ? n : null) }
  /** Forgets who's pointed at, until the pointer moves again. */
  forget() { this.pointed = null; this.host.style.cursor = '' }
  /** The card for whoever's pointed at in the fan. It hangs in the open sky, as near them as it can without covering any of the family. */
  tip: HTMLElement | null = null
  private hung = ''; private hangs: { on: string; at: Pt } | null = null
  private hang() {
    const el = this.tip, s = this.scene as FanScene | null, n = el && this.opts.dot && s?.mode === 'fan' ? this.bodies.get(this.opts.dot)?.node : null; if (!el || !n?.wedge) { this.hung = ''; this.hangs = null; return }
    const c = { x: this.cam.x.x, y: this.cam.y.x, z: this.cam.z.x }, { a0, a1, r0, r1 } = n.wedge, a = (a0 + a1) / 2, m = (r0 + r1) / 2, dx = (s!.cx - Math.cos(a) * m) * c.z + c.x, dy = (s!.cy - Math.sin(a) * m) * c.z + c.y, right = this.host.clientWidth - this.opts.inset.right - 32
    const w = el.offsetWidth, h = el.offsetHeight, key = [n.key, dx.toFixed(0), dy.toFixed(0), c.z.toFixed(3), right, w].join(' '); if (key === this.hung) return; this.hung = key
    // It's about their picture and name if they show, and the dot if they don't
    const both = (n: Node) => { const { name, pic } = onScreen(n, c); return [name, pic].filter((b): b is Box => !!b) }, mine = this.bodies.get(n.key)?.el && !this.bodies.get(n.key)!.cut.to ? both(n) : [], pic = mine[1]
    const by = pic && this.zoomed ? pic : mine.length ? { x0: Math.min(...mine.map((b) => b.x0)), y0: Math.min(...mine.map((b) => b.y0)), x1: Math.max(...mine.map((b) => b.x1)), y1: Math.max(...mine.map((b) => b.y1)) } : { x0: dx, x1: dx, y0: dy, y1: dy }
    const names = [...this.bodies.values()].flatMap((b) => (b.el && !b.leaving && !b.cut.to ? both(b.node) : [])), mid = this.host.clientWidth / 2, red = redOf(s!, this.onWay, c.z).map(([x, y]): Pt => [x * c.z + c.x, y * c.z + c.y])
    names.push({ x0: mid - look.card.bar, x1: mid + look.card.bar, y0: this.host.clientHeight - 110, y1: this.host.clientHeight }) // the bar
    const to = cardSpot({ by, beside: !!pic && this.zoomed, w, h, room: { x0: 32, x1: right, y0: 88, y1: this.host.clientHeight - 32 }, names, red, slice: (x, y) => sliceAt(s!, (x - c.x) / c.z, (y - c.y) / c.z), was: this.hangs?.on === n.key ? this.hangs.at : null })
    this.hangs = { on: n.key, at: [to[0] - (by.x0 + by.x1) / 2, to[1] - (by.y0 + by.y1) / 2] }
    el.style.transform = `translate(${Math.round(to[0])}px,${Math.round(to[1])}px)`
  }
  private sliding = false
  private listen(on: { signal: AbortSignal }) {
    const h = this.host, touches = new Map<number, PointerEvent>(); let pace = new Pace(), start = { x: 0, y: 0, cx: 0, cy: 0, z: 1, d: 0 }, moved = false
    const spot = (e: { clientX: number; clientY: number }) => { const r = h.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
    const middle = () => { const p = [...touches.values()].map(spot), n = p.length; return { x: p.reduce((s, q) => s + q.x, 0) / n, y: p.reduce((s, q) => s + q.y, 0) / n, d: n > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 } }
    const grab = () => { const m = middle(), c = this.cam; start = { x: m.x, y: m.y, cx: c.x.x, cy: c.y.x, z: c.z.x, d: m.d } }
    const slide = (e: PointerEvent) => { const s = this.opts.slide; if (s) s(this.pieceUnder(spot(e), true)) }
    // A browser can move a touch click onto a nearby button. Keep the actual fan
    // hit, but let the click decide whether the gesture activated anything.
    const button = (el: Element | null) => el?.closest<HTMLElement>('.tree-p, .tree-over, .tree-quiet') ?? null
    const dragDistance = 6
    const clickWindow = 400
    type Tap = { down: PointerEvent; el: HTMLElement | null; cancelled: boolean; end?: PointerEvent; exactOnly?: boolean }
    const taps = new Map<number, Tap>()
    // A real mouse pointerdown clears the compatibility candidates. WebKit's compatibility
    // mousedown follows touchend directly, without a mouse pointerdown.
    let compatibilityDown = false
    h.addEventListener('mousedown', (e) => { compatibilityDown = e.isTrusted && taps.size > 0 }, on)
    const checkTap = (e: PointerEvent) => {
      const tap = taps.get(e.pointerId)
      if (!tap || tap.end || e.pointerType !== 'touch') return
      if (e.type === 'pointercancel' || Math.hypot(e.clientX - tap.down.clientX, e.clientY - tap.down.clientY) >= dragDistance) tap.cancelled = true
      if (e.type === 'pointermove') return
      tap.end = e
      setTimeout(() => { if (taps.get(e.pointerId) === tap) taps.delete(e.pointerId) }, clickWindow)
    }
    const takeTap = (e: PointerEvent) => {
      if (!e.detail) return null
      for (const [id, tap] of taps) {
        const { down, end } = tap
        if (!end || e.timeStamp < end.timeStamp || e.timeStamp - end.timeStamp > clickWindow) continue
        const compatibility = compatibilityDown && e.pointerType === 'mouse' && e.isTrusted && down.isTrusted
        if (!compatibility && e.pointerType && e.pointerType !== 'touch') continue
        if (!compatibility && e.pointerId != null && e.pointerId !== id) continue
        if (compatibility || !e.pointerType || e.pointerId == null) {
          if (tap.exactOnly) continue
          // WebKit shifted both axes by 13 CSS pixels in the phone fan.
          const near = (p: PointerEvent) => Math.hypot(e.clientX - p.clientX, e.clientY - p.clientY) <= 24
          if (!near(down) && !near(end)) continue
        }
        taps.delete(id)
        return tap
      }
      return null
    }
    h.addEventListener('pointerdown', (e) => {
      compatibilityDown = false
      if (e.isPrimary || e.pointerType !== 'touch') {
        // A cancelled gesture can still send a late click. Only its own touch ID can match it now.
        for (const [id, tap] of taps) {
          if (tap.cancelled && tap.end && id !== e.pointerId) tap.exactOnly = true
          else taps.delete(id)
        }
      }
      if (this.scene?.mode === 'fan' && e.pointerType === 'touch') {
        for (const tap of taps.values()) tap.cancelled = true
        taps.set(e.pointerId, { down: e, el: button(document.elementFromPoint(e.clientX, e.clientY)), cancelled: !e.isPrimary })
      }
      if (this.opts.slide) { this.sliding = true; try { h.setPointerCapture(e.pointerId) } catch { /* it's already let go */ } return slide(e) }
      if (this.opts.scrolls || (e.pointerType === 'mouse' && e.button)) return
      if (!touches.size) { moved = false; pace = new Pace() }
      touches.set(e.pointerId, e); pace.add(e); grab()
    }, on)
    h.addEventListener('pointermove', (e) => {
      checkTap(e)
      if (this.opts.slide) { if (this.sliding) slide(e); return }
      if (!touches.has(e.pointerId)) { if (this.scene?.mode === 'fan' && e.pointerType === 'mouse') this.point(this.pieceUnder(spot(e))); return }
      touches.set(e.pointerId, e); const m = middle()
      if (!moved && Math.hypot(m.x - start.x, m.y - start.y) < dragDistance && (touches.size < 2 || Math.abs(m.d - start.d) < dragDistance)) return
      if (!moved) { moved = true; this.held = 1; grab(); try { h.setPointerCapture(e.pointerId) } catch { /* it's already let go */ } }
      pace.add(e); const c = this.cam, z = start.d && m.d ? this.zoomIn((start.z * m.d) / start.d) : start.z, wx = (start.x - start.cx) / start.z, wy = (start.y - start.cy) / start.z
      const [x, y] = [m.x - wx * z, m.y - wy * z], b = this.bounds(z), soft = (v: number, lo: number, hi: number) => (v < lo ? lo - resist(lo - v, 90) : v > hi ? hi + resist(v - hi, 90) : v)
      c.z.set(z); c.x.set(soft(x, b.x0, b.x1)); c.y.set(soft(y, b.y0, b.y1)); this.wake()
    }, on)
    const up = (e: PointerEvent) => {
      checkTap(e)
      this.sliding = false
      if (!touches.delete(e.pointerId)) return
      if (touches.size) return grab()
      // Fan touch drags are suppressed by their own tap, never by the next unrelated click.
      if (e.pointerType === 'touch' && this.scene?.mode === 'fan') moved = false
      if (!this.held) return
      this.held = 0; this.pull = look.move.slide; const c = this.cam, b = this.bounds(c.z.x), [vx, vy] = pace.speed(e)
      c.x.v = vx; c.y.v = vy; c.x.to = Math.min(b.x1, Math.max(b.x0, c.x.x + vx * 0.22)); c.y.to = Math.min(b.y1, Math.max(b.y0, c.y.x + vy * 0.22)); c.z.to = Math.max(this.home.z, c.z.x); if (c.z.to === this.home.z) { c.x.to = this.home.x; c.y.to = this.home.y }
      this.wake()
    }
    h.addEventListener('pointerup', up, on); h.addEventListener('pointercancel', up, on)
    h.addEventListener('wheel', (e) => {
      if (this.opts.scrolls) return
      const c = this.cam, p = spot(e), pinch = e.ctrlKey || e.metaKey || this.scene?.mode === 'fan'
      if (this.opts.slide || (!pinch && !this.zoomed)) return
      e.preventDefault()
      if (pinch) this.closer(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022) * (e.deltaMode ? 16 : 1)), p, true)
      else { const b = this.bounds(c.z.to); c.x.set(Math.min(b.x1, Math.max(b.x0, c.x.x - e.deltaX))); c.y.set(Math.min(b.y1, Math.max(b.y0, c.y.x - e.deltaY))); this.dirty = true; this.wake() }
    }, { ...on, passive: false })
    h.addEventListener('click', (e) => {
      const s = this.scene; if (!s) return
      const touch = s.mode === 'fan' ? takeTap(e) : null
      const el = touch ? touch.el : button(e.target as Element)
      if (touch?.cancelled || (moved && e.detail) || (this.opts.slide && !el)) { moved = false; e.preventDefault(); return }
      const o = el?.dataset.root && s.over.find((x) => x.root === el.dataset.root); if (o) return this.hooks.over(o)
      const n = el?.dataset.key && this.bodies.get(el.dataset.key)?.node; if (n) return this.hooks.press(n)
      const piece = s.mode === 'fan' ? this.pieceUnder(spot(touch?.down ?? e)) : null; if (piece) this.hooks.press(piece); else this.hooks.empty()
    }, on)
    const point = (e: Event) => { const el = (e.target as Element).closest?.<HTMLElement>('.tree-p, .tree-over'), k = el?.dataset.root ?? el?.dataset.key ?? null; this.warm(k && this.scene?.over.some((o) => o.root === k) ? k : null) }
    h.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') point(e) }, on); h.addEventListener('pointerleave', () => { this.warm(null); if (!this.opts.slide) this.point(null) }, on)
    h.addEventListener('focusin', (e) => { point(e); const el = e.target as HTMLElement; if (this.scene?.mode === 'fan' && el.matches(':focus-visible')) { const n = this.bodies.get(el.dataset.key ?? '')?.node ?? null; if (this.opts.slide) this.opts.slide(n); else this.point(n) } this.reveal(el) }, on); h.addEventListener('focusout', () => { this.warm(null); if (!this.opts.slide) this.point(null) }, on)
    h.addEventListener('keydown', (e) => this.key(e), on)
  }
  pieceUnder(p: { x: number; y: number }, near = false) { const c = this.cam; return pieceAt(this.scene as FanScene, (p.x - c.x.x) / c.z.x, (p.y - c.y.x) / c.z.x, near) }
  private zoomIn(z: number) {
    const most = this.scene?.zoom ?? 2.5, least = this.home.z
    if (this.besidePage) z = Math.min(z, this.besidePage.max)
    return z < least ? least - resist(least - z, 0.25) : z > most ? most + resist(z - most, most * 0.1) : z
  }
  /** How far the drawing may be moved. When all of it fits, it doesn't. */
  private bounds(z: number) {
    const w = this.host.clientWidth - this.opts.inset.right, h = this.host.clientHeight, e = this.edges(), one = (a: number, b: number, room: number, rest: number, pad: number) => { const lo = room - pad - b * z, hi = pad - a * z; return z <= this.home.z * 1.001 ? [rest, rest] : lo < hi ? [lo, hi] : [(lo + hi) / 2, (lo + hi) / 2] }
    if (this.besidePage && z > this.home.z * 1.001) return this.besidePage.bounds(z)
    const [x0, x1] = one(e.x0, e.x1, w, this.home.x, 60), [y0, y1] = one(e.y0, e.y1, h, this.home.y, (this.opts.text ?? 1) > 1 ? 148 : 110)
    return { x0, x1, y0, y1 }
  }
  private edgeOf: { s: Scene; b: Box } | null = null
  private edges(): Box { const s = this.scene!; if (this.edgeOf?.s !== s && s.mode === 'fan') { const f = s as FanScene; this.edgeOf = { s, b: { x0: f.cx - f.far, x1: f.cx + f.far, y0: f.cy - f.far, y1: f.cy + (f.wheel ? f.far : look.conor + 40) } } } if (this.edgeOf?.s !== s) { const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }; for (const n of s.nodes) { const q = pressBox(n, 0); b.x0 = Math.min(b.x0, q.x0); b.x1 = Math.max(b.x1, q.x1); b.y0 = Math.min(b.y0, q.y0); b.y1 = Math.max(b.y1, q.y1) } this.edgeOf = { s, b } } return this.edgeOf.b }
  /** Comes closer, or goes back, around one spot. */
  closer(by: number, p = { x: (this.host.clientWidth - this.opts.inset.right) / 2, y: this.host.clientHeight / 2 }, now = false) {
    // Close enough is when the ring under the fingers is about half the screen. Any closer and there's only one color.
    const c = this.cam, ring = this.scene?.mode === 'fan' && by > 1 ? this.pieceUnder(p, true)?.wedge ?? { r0: 0, r1: look.conor * 2 } : null, most = ring ? Math.max(c.z.to, Math.min(this.scene!.zoom ?? 2.5, (this.host.clientHeight * 0.5) / (ring.r1 - ring.r0))) : this.scene?.zoom ?? 2.5
    const z = Math.min(most, this.besidePage?.max ?? Infinity, Math.max(this.home.z, c.z.to * by)), k = z / c.z.to, b = this.bounds(z), x = Math.min(b.x1, Math.max(b.x0, p.x - (p.x - c.x.to) * k)), y = Math.min(b.y1, Math.max(b.y0, p.y - (p.y - c.y.to) * k))
    this.pull = look.move.slide; if (now || this.still) { c.x.set(x); c.y.set(y); c.z.set(z) } else { c.x.to = x; c.y.to = y; c.z.to = z }
    this.dirty = true; this.wake()
  }
  get zoomed() { return this.cam.z.to > this.home.z * 1.02 }
  back() { this.aim(this.still); this.pull = look.move.slide; const c = this.cam; if (this.still) { c.z.set(this.home.z); c.x.set(this.home.x); c.y.set(this.home.y) } else { c.z.to = this.home.z; c.x.to = this.home.x; c.y.to = this.home.y } this.dirty = true; this.wake() }
  /** Tabbing to somebody out of sight brings them into it. */
  private reveal(el: HTMLElement) {
    this.host.scrollTo(0, 0)
    // Somebody who's still waiting off the top comes into view for a keyboard or a screen reader
    const k = el.dataset.key ?? el.dataset.root, b0 = k && this.waits.has(k) && this.up < 1 ? this.bodies.get(k) : null, page = this.scroller(); if (b0 && page) return page.scrollTo({ top: b0.to.y - page.clientHeight * 0.4, behavior: 'instant' })
    if (this.opts.scrolls || !el.matches(':focus-visible') || !this.zoomed) return
    const b = el.dataset.key ? this.bodies.get(el.dataset.key) : null; if (!b) return
    const c = this.cam, w = this.host.clientWidth - this.opts.inset.right, h = this.host.clientHeight, x = b.to.x * c.z.to + c.x.to, y = b.to.y * c.z.to + c.y.to; if (!b.cut.to && x > 80 && x < w - 80 && y > 120 && y < h - 120) return
    const q = this.bounds(c.z.to); c.x.to = Math.min(q.x1, Math.max(q.x0, w / 2 - b.to.x * c.z.to)); c.y.to = Math.min(q.y1, Math.max(q.y0, h / 2 - b.to.y * c.z.to)); this.wake()
  }
  /** In the fan, up is a parent, down is the child, and left and right go around the ring. */
  private around(e: KeyboardEvent, n: Node, [dx, dy]: number[]) {
    const s = n.slot!, ring = () => this.scene!.nodes.filter((q) => q.wedge && q.slot?.back === s.back).sort((a, b) => a.wedge!.a0 - b.wedge!.a0), to = dy < 0 || !s.child ? (dx > 0 ? s.right ?? s.left : dy > 0 ? null : s.left ?? s.right) : dy > 0 ? s.child : (() => { const all = ring(); return all[all.findIndex((q) => q.key === n.key) + dx]?.slot ?? null })()
    e.preventDefault(); if (!to) return
    this.fill(); (this.bodies.get(to.key)?.el ?? this.unnamed.get(to.key))?.focus({ preventScroll: true })
  }
  /** Arrows go to whoever stands that way. */
  private key(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === '+' || e.key === '=') return this.closer(1.4); if (e.key === '-') return this.closer(1 / 1.4); if (e.key === '0') return this.back()
    const way = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] } as Record<string, number[]>)[e.key], k = (e.target as HTMLElement).dataset?.key ?? (e.target as HTMLElement).dataset?.root; if (!way || !k) return
    const me = this.bodies.get(k); if (!me) return
    if (this.scene?.mode === 'fan' && me.node.slot) return this.around(e, me.node, way)
    let best: Body | null = null, least = Infinity
    for (const b of this.bodies.values()) { if (b === me || !b.el || b.el.inert) continue; const dx = b.to.x - me.to.x, dy = b.to.y - me.to.y, on = dx * way[0] + dy * way[1], side = Math.abs(dx * way[1]) + Math.abs(dy * way[0]); if (on < 8 || (way[0] && side > 60)) continue; const far = on * (way[1] ? 1.6 : 1) + side * (way[1] ? 1 : 3); if (far < least) { least = far; best = b } }
    if (best) { e.preventDefault(); best.el!.focus({ preventScroll: !this.opts.scrolls }) }
  }
  focus(key: string) { this.bodies.get(key)?.el?.focus({ preventScroll: true }) }
}
