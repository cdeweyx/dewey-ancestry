// Pictures for the browser tests that need more than the made-up family has.
// The sample has one picture, too few for a wall, so it's lent some: ruled pages in every shape, with nobody on them.
const SHAPES = [[1200, 800], [800, 1200], [1500, 300], [1000, 1000], [1400, 900], [1600, 220], [900, 1300], [1200, 700]]
export const LENT = Array.from({ length: 24 }, (_, i) => {
  const [w, h] = SHAPES[i % SHAPES.length], record = i % 3 === 2, src = `img/lent-${w}-${h}-${i}.svg`
  return { id: `lent-${i}`, kind: record ? 'Record' : 'Photo', people: [`p${1 + (i % 4)}`], title: `${record ? 'A ruled page' : 'A ruled card'} ${i + 1}`, caption: 'Drawn for this test.', why: 'Drawn for this test.', sure: '', label: 'On record', missing: '', source: 'Drawn for this test', url: null, year: 2004 - i * 13, about: i % 5 === 0, zoom: record ? [0.1, 0.3, 0.6, 0.2] : null, reads: record ? 'Ruled lines' : '', max: null, width: w, height: h, sizes: [{ w, src }], face: null }
})
const drawn = (url) => { const [, w, h] = /lent-(\d+)-(\d+)/.exec(url).map(Number); return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#e9e2cf"/>${Array.from({ length: Math.floor(h / 40) }, (_, n) => `<path d="M20 ${n * 40 + 30}H${w - 20}" stroke="#8a7f66" stroke-width="2"/>`).join('')}</svg>` }
/** `change` may do something else to the family file on its way. */
export const lend = async (p, change = (x) => x) => {
  await p.route(/\/data\/[^/]*\.json/, async (r) => {
    const res = await r.fetch(), j = await res.json(), add = (id, who) => { if (who) who.pictures = [...(who.pictures ?? []), ...structuredClone(LENT.filter((x) => x.people[0] === id))] }
    if (Array.isArray(j.people)) for (const x of j.people) add(x.id, /^p[1-4]$/.test(x.id) ? x : null); else for (const id of ['p1', 'p2', 'p3', 'p4']) if (j.people?.[id]?.pictures) add(id, j.people[id])
    if (j.format) j.views = { ...j.views, artifacts: 'parts/lent/' }
    await r.fulfill({ response: res, json: change(j) })
  })
  await p.route(/\/img\/lent-/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: drawn(r.request().url()) }))
  await p.route(/\/parts\/lent\//, (r) => (r.request().url().endsWith('index.json') ? r.fulfill({ json: { pages: { 'lent-20': { width: 2000, height: 2600, sizes: [{ w: 2000, src: 'lent-2000-2600.svg' }], at: [0.1, 0.4, 0.7, 0.346], lines: [[0.15, 0.44, 0.5, 0.03]] }, 'lent-5': { width: 2000, height: 2600, sizes: [{ w: 2000, src: 'lent-2000-2600.svg' }], at: [0.1, 0.4, 0.8, 0.085], lines: [[0.15, 0.44, 0.5, 0.03]] } }, first: { 'lent-20': [0, 0.3], 'lent-5': null } } }) : r.fulfill({ contentType: 'image/svg+xml', body: drawn(r.request().url()) })))
}
/** Plain land for the Places map, which the made-up family has no drawing of: the size of the real sheet, in one color. */
export const lendLand = async (p) => {
  await p.addInitScript(() => { window.__lentLand = true })
  await p.route(/\/view_places[^/]*\/land\.json/, (r) => r.fulfill({ json: { map: { x: -360, y: -230, w: 2160, h: 1360, sizes: [{ w: 2160, src: 'lent-land.svg' }] }, close: {}, land: {}, round: {}, row: {} } }))
  await p.route(/\/lent-land\.svg/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="1360"><rect width="100%" height="100%" fill="#dfe6ec"/></svg>' }))
}
