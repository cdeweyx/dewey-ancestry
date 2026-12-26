// A made-up map and town for the browser tests, since the made-up family has neither: node loads it, nothing runs it by itself.
// A map like the real one: no see-through in its canvas, nothing kept after a frame, and asleep it draws nothing. It's sea on the left and land on the right. `slow` is how long it takes to wake.
const FLIGHT = (slow) => `export const createFlight = async ({ canvas }) => { const gl = canvas.getContext('webgl2', { alpha: false, preserveDrawingBuffer: false }); let on = true, raf = 0
  const draw = () => { raf = 0; if (!on) return; const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w / 2, h); gl.clearColor(.35, .5, .65, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.scissor(w / 2, 0, w, h); gl.clearColor(.9, .85, .7, 1); gl.clear(gl.COLOR_BUFFER_BIT); raf = requestAnimationFrame(draw) }
  window.__flight = { people: [] }; draw()
  const own = { setActive(yes) { if (yes === on) return Promise.resolve(true); if (!yes) { on = false; cancelAnimationFrame(raf); raf = 0; return Promise.resolve(true) } return new Promise((ok) => setTimeout(() => { on = true; if (!raf) draw(); ok(true) }, ${slow})) }, getView: () => ({}), destroy() { on = false } }
  return new Proxy(own, { get: (o, k) => (k === 'then' ? undefined : o[k] ?? (() => Promise.resolve())) }) }`
// And a town that takes a second and a half to climb out of.
const LANDING = `(() => { const said = (text) => ({ label: 'On record', text, source: 'Drawn for this test' })
  window.Landing = { load: async () => {}, can: () => 'land', town: () => null, words: () => ({ land: [said('A made-up town.')], maps: [said('A made-up map, 1911')], card: [] }),
    open: (host, o) => ({ ready: Promise.resolve(), toPage() {}, toInk() {}, toLand() {}, back() {}, setYear() {}, zoom() {}, setInset() {}, pause() {}, close() {}, begin: async () => {}, enter: async () => {}, rise() { setTimeout(() => o.onRise(), 1500) } }) } })()`
/** Whoever has a page and a picture, to put the town under. */
export const somebody = (site) => site.people.find((x) => x.id !== 'you' && x.name.known && x.pictures.length).id
/** Gives this page the map and the town, under `who`. `slow` is how long the map takes to wake. */
export const madeUpTown = async (p, who, slow = 0) => {
  await p.route(/\/data\/[^/]*\.json/, async (r) => { const res = await r.fetch(), j = await res.json(); if (j.parts) { j.parts = { ...j.parts, flight: 'parts/made-up/flight.js', landing: 'parts/made-up/landing.js' }; j.landings = { [who]: { level: 'place', place: 'Merrowton', pitch: 48, at: null } } } await r.fulfill({ response: res, json: j }) })
  await p.route(/parts\/made-up\//, (r) => r.fulfill({ contentType: 'text/javascript', body: /landing/.test(r.request().url()) ? LANDING : FLIGHT(slow) }))
}
