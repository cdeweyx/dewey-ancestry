import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import sharp from 'sharp'
// @ts-expect-error plain scripts
import { NEAR, apart, cutLike, mapFile, shades, strangers } from '../host/check-look.mjs'
// @ts-expect-error plain scripts
import { labelled, townsIn } from '../host/check-towns.mjs'
// @ts-expect-error plain scripts
import sample from '../samples/film.mjs'
import finds from '../samples/finds.json' with { type: 'json' }

const samples = path.join(import.meta.dirname, '../samples')

test('the research’s labels stop a list of towns, even when it’s the same as our own', () => {
  const list = (words: unknown) => labelled(townsIn(`LANDINGS(${JSON.stringify({ harbor: { view: { label: { x: 1, y: 2 } }, words } })})`))
  assert.equal(list({ house: { text: 'The Merrows lived here' } }), null)
  assert.match(list({ house: { text: 'The Merrows lived here', label: 'Probably' } }), /still has 1 of/); assert.match(list({ house: [{ text: 'x', more: [{ label: 'On record' }, { label: 'Family story' }] }] }), /still has 2 of/)
  // A list with nothing in it to look at isn't a pass.
  for (const text of ['LANDINGS({})', 'LANDINGS({"harbor":{"view":{}}})', 'LANDINGS({"harbor":{"words":{}}})', 'let x = 1']) assert.match(labelled(townsIn(text)), /no town with words/, text)
})

test('a picture in the film that isn’t the one it says it is gets stopped', async () => {
  const site = mkdtempSync(path.join(tmpdir(), 'last-look-')); mkdirSync(path.join(site, 'img'))
  const file = new Map((finds as any).items.map((x: any) => [x.id, x.file])), from = (o: any) => path.join(samples, o.find ? String(file.get(o.find)) : `film/${o.file}`)
  try {
    const ours: any = structuredClone(sample), pics: any = {}; ours.pics.list.crop = [.1, .1, .6, .5]; ours.pics.porch.trim = true
    // The film's pictures, made the way the site makes them.
    for (const [k, o] of Object.entries<any>(ours.pics)) {
      const b = readFileSync(from(o)), made = o.crop || o.trim ? await cutLike(b, o) : b, { width } = await sharp(made).metadata(), sizes = []
      for (const asked of o.widths) { const w = Math.min(asked, width!), src = `img/${k}-${w}.webp`; writeFileSync(path.join(site, src), await mapFile(made, asked, w)); sizes.push({ w, src }); if (w === width) break }
      pics[k] = { sizes }
    }
    const look = async (change?: (p: any) => void) => { const p = structuredClone(pics); change?.(p); return (await strangers({ pics: p }, ours, { from, site })).wrong.join('\n') }
    const { wrong, seen } = await strangers({ pics }, ours, { from, site }); assert.deepEqual(wrong, []); assert.ok(seen.looks > 5 && seen.maps === 4 && seen.far <= NEAR, JSON.stringify(seen))
    assert.match(await look((p) => { p.porch.sizes = p.june.sizes }), /picture porch doesn't look like ours/); assert.match(await look((p) => { p.june.sizes[0] = p.doorstep.sizes[0] }), /picture june doesn't look like ours/)
    // A cut that isn't the film's is a different picture too.
    writeFileSync(path.join(site, 'img/whole.webp'), await sharp(readFileSync(from(ours.pics.list))).webp().toBuffer()); assert.match(await look((p) => { p.list.sizes = [{ w: 900, src: 'img/whole.webp' }] }), /picture list doesn't look like ours/)
    // One picture of the map for another, and the right one saved again, which looks the same.
    assert.match(await look((p) => { p.far.sizes = p.near.sizes }), /picture far isn't our own picture of the map, byte for byte/)
    const far = readFileSync(from(ours.pics.far)), again = await sharp(far).resize({ width: 1600 }).webp({ quality: 60 }).toBuffer(); writeFileSync(path.join(site, 'img/again.webp'), again)
    assert.ok(apart(await shades(far), await shades(again)) < NEAR); assert.match(await look((p) => { p.far.sizes = [{ w: 1600, src: 'img/again.webp' }] }), /picture far isn't our own/)
    // Nothing of ours to compare with isn't a pass.
    assert.match((await strangers({ pics }, ours, { from: () => null, site })).wrong.join(), /isn't there, so nothing can be compared/)
  } finally { rmSync(site, { recursive: true, force: true }) }
})
