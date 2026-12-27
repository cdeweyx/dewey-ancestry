// The first frame, without a browser: public/first.js run on a made-up page, against a camera we know. A still has to lie where the map
// will have the same ground, a press on somebody in it has to find them, and an address with no map shows none.
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import vm from 'node:vm'
// @ts-ignore: a plain script
import { KINDS, without } from '../tools/still/kinds.mjs'
// @ts-ignore: a plain script
import { take } from '../tools/still/take.mjs'

const code = readFileSync(new URL('../app/public/first.js', import.meta.url), 'utf8')
/** A camera over flat ground, like the map's: where it puts a spot, in px, and how deep it is. */
const camera = (W: number, H: number, { x: cx, z: cz, d, pitch = 24 }: { x: number; z: number; d: number; pitch?: number }) => (x: number, _y: number, z: number) => {
  const p = (pitch * Math.PI) / 180, f = Math.tan(Math.PI / 10), dz = z - cz + Math.cos(p) * d, up = -Math.sin(p) * d, c = dz * Math.cos(p) - up * Math.sin(p), u = up * Math.cos(p) + dz * Math.sin(p)
  return [((x - cx) / (f * (W / H) * c)) * 0.5 * W + W / 2, H / 2 - (u / (f * c)) * 0.5 * H, c]
}
type Sums = { seen(p: unknown): number[]; by(a: number[], b: number[]): number[]; back(a: number[]): number[]; even(a: number[]): number[] }
const open = (stills: unknown[], { W = 390, H = 844, hash = '', loaded = Promise.resolve() as Promise<unknown> } = {}) => {
  const on: Record<string, ((e: any) => void)[]> = {}, img = { style: {} as Record<string, string>, isConnected: false, src: '', decode: () => loaded, remove() { img.isConnected = false } }, gone: string[] = []
  const box = { hidden: false, style: {} as Record<string, string>, prepend: () => { img.isConnected = true }, addEventListener: (k: string, f: any) => (on[k] ??= []).push(f) }
  const map = { content: 'the map’s files' }, head: unknown[] = [], location = { hash }, window: any = {}
  const document = { documentElement: { dataset: {}, classList: { toggle() {} } }, querySelector: (q: string) => q === '.first' ? box : q === 'script[data-stills]' ? { textContent: JSON.stringify(stills) } : q === 'template[data-map]' ? map : q.startsWith('script[type=module]') ? null : { remove: () => gone.push(q) }, createElement: () => img, head: { append: (x: unknown) => head.push(x) } }
  const page: any = { window, document, location, innerWidth: W, innerHeight: H, matchMedia: (m: string) => ({ matches: m === 'yes' }), addEventListener: (k: string, f: any) => (on[k] ??= []).push(f), performance, setTimeout: () => 0, requestAnimationFrame: (f: any) => setImmediate(() => f(performance.now() + 1000)), Promise }
  vm.runInNewContext(code, page)
  const fire = (k: string, e = {}) => on[k]?.forEach((f) => f({ clientX: 0, clientY: 0, pointerType: 'touch', ...e }))
  /** Where a spot on the still, in px of this screen, ends up. */
  const lands = (x: number, y: number) => { const m = /matrix3d\((.+)\)/.exec(img.style.transform)![1].split(',').map(Number), w = m[3] * x + m[7] * y + m[15]; return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w] }
  return { page, img, box, head, gone, location, still: window.still, sums: window.still.sums as Sums, fire, lands }
}
const near = (a: number[], b: number[], by: number, what: string) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < by, `${what}: ${a.map((x) => x.toFixed(2))} and ${b.map((x) => x.toFixed(2))}`)
const HOME = { x: -9.5, z: 6.5, d: 25 }, SPOTS = [[-9, 7], [-12, 9], [-6, 12], [-9, 18]]
/** A still taken at 390x844, with the way it lies at two other sizes, each seen from a little elsewhere as the map does. */
const EYES = [[390, 844, HOME], [360, 640, { x: -9.4, z: 6.8, d: 23 }], [430, 932, { x: -9.6, z: 6.4, d: 24.5 }]] as const
const made = () => {
  const { sums } = open([]), g = (W: number, H: number, eye: typeof HOME) => { const p = open([], { W, H }); return p.sums.seen(camera(W, H, eye)) }, ground = g(390, 844, HOME)
  return { src: 'img/a.webp', media: 'yes', ground: [...ground], at: EYES.map(([W, H, eye]) => [W, H, ...sums.even(sums.by(g(W, H, eye), sums.back(ground)))]), people: [['p1', .4, .5, .6, .6], ['p2', .4, .62, .6, .66], ['p1', .3, .61, .5, .63]] }
}

test('a still lies exactly where the map has the same ground, at every size it was measured at', () => {
  for (const [W, H, eye] of EYES) {
    const p = open([made()], { W, H }), was = camera(390, 844, HOME), now = camera(W, H, eye)
    assert.equal(p.img.src, 'img/a.webp')
    for (const [x, z] of SPOTS) { const [a, b] = was(x, 0.2, z), [c, d] = now(x, 0.2, z); near(p.lands((a / 390) * W, (b / 844) * H), [c, d], 0.05, `${W}x${H}, ${x} ${z}`) }
  }
})
test('a phone’s still goes on below the window, lying where the map has that ground too, and any other ends with it', () => {
  for (const [W, H, eye] of EYES) {
    const p = open([{ ...made(), tall: (844 + 264) / 844 }], { W, H }), was = camera(390, 844, HOME), now = camera(W, H, eye), high = parseFloat(p.img.style.height)
    assert.ok(Math.abs(high - H * 1108 / 844) < 0.01 && p.box.style.backgroundSize === `100% ${p.img.style.height}`, p.img.style.height)
    let under = 0
    for (let z = 6; z > -20; z -= .25) { const [a, b] = was(-9, 0.2, z), [c, d] = now(-9, 0.2, z); if (b > 1108 || b < 844) continue; under++; near(p.lands((a / 390) * W, (b / 844) * H), [c, d], 0.05, `${W}x${H}, ${z}`) }
    assert.ok(under, 'some of them are below the window')
  }
  const p = open([made()]); assert.equal(p.img.style.height, '844px'); assert.equal(p.box.style.backgroundSize, '100% 844px')
})
test('only an upright phone’s stills have ground below the window', () => { assert.deepEqual(KINDS.filter((x: any) => x.below).map((x: any) => x.name), ['phone', 'phone-bars', 'phone-low']) })
test('at a size in between it’s a few pixels off, and it’s exact before the map takes over', async () => {
  const W = 393, H = 852, eye = { x: -9.52, z: 6.48, d: 24.9 }, was = camera(390, 844, HOME), now = camera(W, H, eye)
  for (const calm of [true, false]) {
    const p = open([made()], { W, H }), off = (by: number) => { for (const [x, z] of SPOTS) { const [a, b] = was(x, 0.2, z), [c, d] = now(x, 0.2, z); near(p.lands((a / 390) * W, (b / 844) * H), [c, d], by, `${x} ${z}`) } }
    off(12); const far = await p.still.meet(now, calm); assert.ok(far > 0 && far < 12, `${far}`); off(0.05)
  }
})
test('a press on somebody in the still opens them, and a drag or the open sea opens nobody', () => {
  const press = (x: number, y: number, up = [x, y], size = {}) => { const p = open([made()], size); p.fire('pointerdown', { clientX: x, clientY: y }); p.fire('click', { clientX: up[0], clientY: up[1] }); return p.location.hash }
  assert.equal(press(195, 844 * .55), '#/person/p1'); assert.equal(press(195, 844 * .64), '#/person/p2')
  assert.equal(press(20, 60), ''); assert.equal(press(195, 844 * .55, [195, 500]), '')
  const p = open([made()], { W: 360, H: 640 }), [x, y] = p.lands(.5 * 360, .55 * 640); assert.equal(press(x, y, [x, y], { W: 360, H: 640 }), '#/person/p1', 'on another size of screen too')
})
test('only an address with the map asks for it and shows the still, and the still comes when somebody goes there', async () => {
  for (const hash of ['', '#/', '#/person/p1']) { const p = open([made()], { hash }); await p.still.shown; await null; assert.ok(!p.box.hidden && p.img.src && p.head.length === 1, hash) }
  const tree = open([made()], { hash: '#/tree' }); assert.ok(tree.box.hidden && !tree.img.src && !tree.head.length)
  await tree.still.shown; assert.ok(!tree.head.length); tree.still.show(); assert.ok(!tree.box.hidden && tree.img.src)
  assert.ok(!open([]).still.has() && !open([{ ...made(), media: 'no' }]).still.has() && !open([{ ...made(), media: 'no' }]).img.src)
})
test('the map’s files wait for the still, whether it comes or not', async () => {
  const soon = () => new Promise((ok) => setTimeout(ok, 5)); let come = () => {}, fail = () => {}
  const p = open([made()], { loaded: new Promise<void>((ok) => { come = ok }) }); await soon(); assert.equal(p.head.length, 0); come(); await soon(); assert.equal(p.head.length, 1)
  const q = open([made()], { loaded: new Promise<void>((_, no) => { fail = no }) }); await soon(); assert.equal(q.head.length, 0); fail(); await soon(); assert.equal(q.head.length, 1)
  const none = open([]); await soon(); assert.equal(none.head.length, 1, 'with none there’s nothing to wait for')
})
test('only a still that can be seen counts as shown, and nobody can be pressed in one that can’t', async () => {
  assert.equal(await open([made()]).still.shown, true); assert.equal(await open([]).still.shown, false)
  const p = open([made()], { loaded: Promise.reject(new Error('can’t be drawn')) }); assert.ok(p.still.has(), 'until it’s known'); assert.equal(await p.still.shown, false)
  assert.ok(!p.still.has() && !p.img.isConnected && !p.box.style.backgroundImage); p.fire('pointerdown', { clientX: 195, clientY: 464 }); p.fire('click', { clientX: 195, clientY: 464 }); assert.equal(p.location.hash, '')
  assert.equal(await p.still.meet(camera(390, 844, HOME), false), 0, 'and the map comes in on its own')
})
test('with no still, or a map that can’t say where it is, the handover is over at once', async () => {
  assert.equal(await open([]).still.meet(camera(390, 844, HOME), false), 0)
  assert.equal(await open([made()]).still.meet(undefined, false), 0); assert.equal(await open([made()]).still.meet(() => [NaN, NaN, NaN], false), 0)
})
test('every screen has one still, and only one', () => {
  const fits = (media: string, W: number, H: number) => [...media.matchAll(/\((min|max)-(width|height|aspect-ratio): ([\d/]+)(?:px)?\)/g)].every(([, end, of, v]) => { const [a, b = 1] = v.split('/').map(Number), at = of === 'width' ? W : of === 'height' ? H : W / H; return end === 'min' ? at >= a / b : at <= a / b })
  for (const k of KINDS) for (const [W, H] of k.sizes) assert.deepEqual(KINDS.filter((x: any) => fits(x.media, W, H)).map((x: any) => x.name), [k.name], `${W}x${H}`)
  // Either side of where one kind of phone ends and the next one starts
  for (const [W, H, name] of [[520, 1000, 'phone'], [521, 1000, 'phone-bars'], [393, 660, 'phone-bars'], [629, 1000, 'phone-bars'], [377, 599, 'phone-bars'], [630, 1000, 'phone-low'], [378, 600, 'phone-low'], [375, 553, 'phone-low'], [599, 750, 'phone-low'], [600, 750, 'low']] as const) assert.deepEqual(KINDS.filter((x: any) => fits(x.media, W, H)).map((x: any) => x.name), [name], `${W}x${H}`)
  for (let W = 300; W <= 760; W++) for (let H = 480; H < 1000; H++) assert.equal(KINDS.filter((x: any) => fits(x.media, W, H)).length, 1, `${W}x${H}`)
  for (let W = 300; W < 2600; W += 37) for (let H = 280; H < 1500; H += 31) assert.equal(KINDS.filter((x: any) => fits(x.media, W, H)).length, 1, `${W}x${H}`)
})
test('a set of stills has to have one for every kind of screen, taken at the sizes we ask for now', () => {
  const all = () => KINDS.map((k: any) => ({ media: k.media, at: k.sizes.map(([w, h]: number[]) => [w, h, 1, 0, 0, 0, 1, 0, 0, 0, 1]) })), low = KINDS.findIndex((k: any) => k.name === 'phone-low')
  assert.deepEqual(without(all()), []); assert.deepEqual(without(all().toSpliced(low, 1)), ['phone-low'])
  const old = all(); old[low - 1].at.pop(); assert.deepEqual(without(old), ['phone-bars'], 'one size wasn’t measured'); old[low].media = '(max-width: 1px)'; assert.deepEqual(without(old), ['phone-bars', 'phone-low'])
})
test('the map is told to hold its sway before any still is taken', async () => {
  const did: string[] = [], real = globalThis.fetch, out = mkdtempSync(path.join(tmpdir(), 'stills-')); globalThis.fetch = (async () => Response.json({ people: [], relatives: [] })) as any
  const page = { addInitScript: async (f: any) => { did.push(String(f)) }, goto: async () => { did.push('goto'); throw new Error('far enough') } }
  try { await assert.rejects(take('http://localhost/', out, ['phone-low'], (async () => ({ newContext: async () => ({ newPage: async () => page }), close: async () => {} })) as any), /far enough/) } finally { globalThis.fetch = real; rmSync(out, { recursive: true }) }
  const at = did.findIndex((x) => x.includes('__calm = 1')); assert.ok(at >= 0 && at < did.indexOf('goto'), did.join(' then '))
})
