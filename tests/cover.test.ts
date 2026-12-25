// The password page's cover opening onto the Overview, without a browser: when cover.js lets it play, and when the site simply loads.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const code = readFileSync(new URL('../app/public/cover.js', import.meta.url), 'utf8')
const soon = () => new Promise((ok) => setImmediate(ok))
/** One way in. `at` is the time since the press, in ms, and `still` settles when the picture is there. */
const come = ({ type = 'navigate', motion = true, still = Promise.resolve(), at = 300, from = true, stills = true, covered = false } = {}) => {
  const on: Record<string, (e: unknown) => void> = {}, names = new Set<string>(), frames: (() => void)[] = [], timers: { f: () => void; ms: number }[] = [], asked: { textContent: string; there: boolean }[] = []
  let done = () => {}, skipped = 0
  const finished = new Promise<void>((ok) => { done = ok }), way = { ready: Promise.resolve(), finished, skipTransition: () => { skipped++; done() } }
  const root = { classList: { add: (...n: string[]) => n.forEach((x) => names.add(x)), remove: (...n: string[]) => n.forEach((x) => names.delete(x)), contains: (x: string) => x === 'covered' && covered } }
  const document = { documentElement: root, querySelector: () => ({ hidden: false }), createElement: () => ({ textContent: '', there: true, remove() { this.there = false } }), head: { appendChild: (x: any) => { asked.push(x); return x } } }
  vm.runInNewContext(code, { window: { onpagereveal: null, still: { shown: still, has: () => stills } }, document, matchMedia: () => ({ matches: motion }), performance: { now: () => at, getEntriesByType: () => [{ type }] }, addEventListener: (k: string, f: any) => { on[k] = f }, requestAnimationFrame: (f: any) => frames.push(f), setTimeout: (f: any, ms: number) => timers.push({ f, ms }), clearTimeout: (n: number) => { if (timers[n - 1]) timers[n - 1].f = () => {} }, Promise, Error })
  const reveal = () => { on.pagereveal?.({ viewTransition: from ? way : null }); frames.forEach((f) => f()) }
  return { reveal, names, asked, timers, end: () => done(), skipped: () => skipped }
}
test('it opens once the still is here, and leaves nothing behind', async () => {
  let here = () => {}; const c = come({ still: new Promise<void>((ok) => { here = ok }) }); c.reveal(); await soon()
  assert.deepEqual([...c.names], ['from-door'], 'shut until then'); here(); await soon(); assert.ok(c.names.has('is-open')); c.end(); await soon()
  assert.equal(c.names.size, 0); assert.ok(!c.asked[0].there, 'and the page has nothing left to play'); assert.equal(c.skipped(), 0)
})
test('a still that comes too late never opens it', async () => {
  let here = () => {}; const c = come({ at: 300, still: new Promise<void>((ok) => { here = ok }) }); c.reveal(); await soon()
  assert.equal(c.timers[0].ms, 500, 'it gives up 0.8 seconds after the press, so with the swing it’s gone within 1.5'); c.timers[0].f(); await soon(); assert.equal(c.skipped(), 1); here(); await soon(); assert.equal(c.names.size, 0)
  const bad = come({ still: Promise.reject(new Error('no picture')) }); bad.reveal(); await soon(); await soon(); assert.equal(bad.skipped(), 1)
  const none = come({ stills: false }); none.reveal(); await soon(); await soon(); assert.equal(none.skipped(), 1, 'nor does a page with none')
  const over = come({ covered: true }); over.reveal(); await soon(); await soon(); assert.equal(over.skipped(), 1, 'nor one that’s covered since the visit may be over')
})
test('Back, a reload and less motion never ask for it', () => {
  for (const x of [{ type: 'back_forward' }, { type: 'reload' }, { motion: false }]) { const c = come(x); c.reveal(); assert.equal(c.asked.length, 0, JSON.stringify(x)) }
  const c = come({ from: false }); c.reveal(); assert.ok(!c.asked[0].there, 'and an address typed in takes it back with the first frame'); assert.equal(c.names.size, 0)
})
