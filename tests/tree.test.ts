// The tree and the fan, on the made-up family and on a bigger one made here. Every rule the drawing has to keep is checked for everybody in it.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { buildFamily, type Family } from '../app/src/data/family.ts'
import type { Person, Picture, Site } from '../app/src/data/types.ts'
import { nameFor, yearOf } from '../app/src/data/words.ts'
import { onScreen, pressBox } from '../app/src/views/tree/box.ts'
import { cardSpot, redOf, sliceAt } from '../app/src/views/tree/card.ts'
import { faults } from '../app/src/views/tree/check.ts'
import { fanLayout, pieceAt, type FanNode } from '../app/src/views/tree/fan.ts'
import { ups } from '../app/src/views/tree/forest.ts'
import { buildKin, type Kin } from '../app/src/views/tree/kin.ts'
import { faceSize, placeFor, treeLayout, type Room } from '../app/src/views/tree/layout.ts'
import { besides, leads, parted, spotOf, strokes, wayDown } from '../app/src/views/tree/lines.ts'
import { look, wide as textWide } from '../app/src/views/tree/look.ts'
import { bringTo, cutRows, phoneLayout } from '../app/src/views/tree/phone.ts'
import type { Scene } from '../app/src/views/tree/scene.ts'
import { fanBeside, fanPath, slideFor } from '../app/src/views/tree/slide.ts'
import { Spring, tick } from '../app/src/views/tree/spring.ts'
// @ts-expect-error a plain script
import { cleanPerson } from '../tools/site/pack.mjs'

const raw = JSON.parse(readFileSync(new URL('../samples/family.json', import.meta.url), 'utf8'))
const siteOf = (people: Person[], relatives: Person[]) => ({ format: 1, title: 'The Merrows', madeUp: true, hosted: false, made: '', people, relatives, landings: {}, parts: { flight: null, landing: null } }) as Site
const pic = (w: number, label = 'On record') => ({ id: 'x', label, face: [{ w, src: '' }] }) as unknown as Picture
const fit = (p: unknown): Person => { const q = cleanPerson(p) as Person; return { ...q, pictures: q.back !== null && q.back > 0 && q.back < 4 ? [pic(400)] : [] } }
const merrows = buildFamily(siteOf(raw.people.map(fit), raw.relatives.map(fit)))

/** About 935 people: eighteen generations that thin out as they go back, with long names, lost names, one parent, second marriages and somebody Conor's stand-in comes from twice. */
function crowd(want = 935): Family {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)]
  const FIRST = [['Amos', 'Otto', 'Elias', 'Bartholomew', 'Hugh', 'Stavros'], ['Ada', 'Lena', 'Keziah', 'Margery', 'Kalliópi', 'Zoë']], LAST = ['Merrow', 'Hale', 'Voss', 'Lockwood', 'Whitcombe', 'Papastathópoulos', 'Pell']
  const people: Person[] = [], beside: Person[] = []; let n = 0
  const make = (back: number | null, is: 0 | 1, born: number, last = pick(LAST)): Person => {
    const known = !(back && back > 6 && rnd() < 0.05), first = pick(FIRST[is]), mid = rnd() < 0.3 ? ` ${pick(FIRST[is])}` : ''
    const p = { id: back === 0 ? 'you' : `x${++n}`, name: { full: known ? `${first}${mid} ${last}` : 'Name not known', short: known ? `${first} ${last}` : 'Name not known', first: known ? first : '', last: known ? last : '', known }, living: born > 1940, back, relation: back === null ? 'Aunt' : '', spouses: [], children: [], parents: [], born: rnd() < 0.08 ? null : { year: born, about: false, text: `${born}` }, died: null, places: [], proof: { level: rnd() < 0.5 ? 'solid' : 'family story', weakest: '' }, story: null, lines: [], pictures: rnd() < (back !== null && back < 6 ? 0.6 : 0.03) ? [pic(pick([40, 90, 400]), pick(['On record', 'Probably', 'Family story']))] : [] } as unknown as Person
    ;(back === null ? beside : people).push(p); return p
  }
  const wed = (a: Person, b: Person) => { a.spouses.push(b.id); b.spouses.push(a.id) }
  let row = [make(0, 0, 1990, 'Merrow')]
  for (let back = 1; back <= 18 && row.length; back++) {
    const next: Person[] = []
    for (const kid of row) {
      const chance = back < 4 ? 1 : back < 8 ? 0.93 : 0.66, year = (kid.born?.year ?? 1990 - back * 30) - 24 - Math.floor(rnd() * 12)
      const dad = rnd() < chance ? make(back, 0, year, kid.name.last || undefined) : null, mum = rnd() < chance && !(back === 2 && kid === row[1]) ? make(back, 1, year + 2) : null
      for (const [p, role] of [[dad, 'father'], [mum, 'mother']] as const) kid.parents.push({ role, id: p?.id ?? null, ...(rnd() < 0.5 ? { unsure: 'Two families had that name.' } : {}) })
      if (dad && mum) wed(dad, mum); next.push(...[dad, mum].filter((x) => !!x))
      for (let i = Math.floor(rnd() * (back < 5 ? 6 : 2)); i > 0 && (dad || mum); i--) { const b = make(null, rnd() < 0.5 ? 0 : 1, (kid.born?.year ?? 1900) + i * 2, kid.name.last || undefined); b.parents = kid.parents.map((q) => ({ ...q })); if (rnd() < 0.4) { const m = make(null, 1, 1900); wed(b, m); const c = make(null, 0, (kid.born?.year ?? 1900) + 28); c.parents = [{ role: 'father', id: b.id }, { role: 'mother', id: m.id }] } }
    }
    if (back === 9 && next.length > 3) { const kid = row.at(-1)!; kid.parents[0] = { role: 'father', id: next[0].id } } // two cousins married, long ago
    row = next.slice(0, 64)
    if (people.length + beside.length > want) row = row.slice(0, 2)
  }
  const second = make(null, 1, 1955); wed(people[1], second)
  return buildFamily(siteOf(people, beside))
}
const many = crowd(), families: [string, Family, Kin][] = [['the Merrows', merrows, buildKin(merrows)], ['a crowd', many, buildKin(many)]]
const room = (width: number, height: number): Room => ({ width, height, top: 92, bottom: 96, side: 28 }), SIZES: [number, number][] = [[1440, 900], [1280, 720]]
const named = (s: Scene) => s.nodes.filter((n) => n.label), everyone = (f: Family) => [...f.people, ...f.beside]

test('the crowd is about as big as the family will be', () => { const n = everyone(many).length; assert.ok(n > 850 && n < 1150, `${n} people`); assert.ok(many.last - many.first > 350) })

for (const [who, f, kin] of families) {
  for (const [w, h] of SIZES) test(`${who} at ${w} by ${h}: nothing touches, crosses or runs off, wherever the tree has moved up to`, () => {
    const bad: string[] = []
    for (const s of kin.slots) { if (s.back && !ups(s).length) continue; const d = treeLayout(kin, room(w, h), { focus: s.key }), wrong = faults(d); if (!d.fits || wrong.length) bad.push(`${s.key}: ${d.fits ? '' : 'does not fit, '}${wrong.slice(0, 3).join(' | ')}`) }
    assert.deepEqual(bad.slice(0, 5), [], `${bad.length} drawings`)
  })
  test(`${who}: whoever's page opens, their name is there and a line leads from it to the bottom`, () => {
    const home = treeLayout(kin, room(1440, 900))
    for (const p of everyone(f)) {
      if (!kin.hangs(p.id)) continue
      const d = treeLayout(kin, room(1440, 900), { focus: placeFor(kin, home, p.id), picked: p.id }), me = named(d).find((n) => n.id === p.id)
      assert.ok(me, `${p.id} is missing`); assert.deepEqual(faults(d).slice(0, 3), [], p.id)
      if (p.id !== 'you') assert.equal(wayDown(d.links, me.key, d.nodes.find((n) => n.slot === kin.you)!.key).at(-1)?.to, 'you', p.id)
    }
  })
  test(`${who}: no row of names is longer than twelve, and the rest are bare branches`, () => {
    for (const s of kin.slots.filter((x) => x.back === 0 || ups(x).length)) {
      const d = treeLayout(kin, room(1920, 1080), { focus: s.key }), rows = new Map<number, number>()
      for (const n of named(d)) if (n.slot && n.slot.back > s.back) rows.set(n.slot.back, (rows.get(n.slot.back) ?? 0) + 1)
      assert.ok(Math.max(0, ...rows.values()) <= look.most, s.key); assert.ok(rows.size <= look.upRows)
      const top = Math.max(s.back, ...rows.keys()); for (const n of named(d)) if (n.slot?.back === top && ups(n.slot).length) assert.ok(d.over.some((o) => o.root === n.key), `${n.key} has branches to press`)
      for (const o of d.over) assert.ok(o.x1 - o.x0 > 43.9 && o.y1 - o.y0 > 43.9)
    }
  })
  test(`${who} on a phone: every line can be followed, and nothing runs off the side`, () => {
    for (const w of [360, 390, 430]) for (const s of kin.slots.filter((x) => x.back > 1)) {
      const d = phoneLayout(kin, { width: w, top: 84, bottom: 20 }, s.key); assert.deepEqual(faults(d).slice(0, 3), [], `${s.key} at ${w}`)
      assert.ok(named(d).some((n) => n.id === s.person.id), `${s.key} at ${w}`)
      for (const n of named(d)) if (n.slot && ups(n.slot).length && !d.walk.includes(n.slot) && n.slot.back > 1) assert.ok(d.over.some((o) => o.root === n.key), `${n.key} leads nowhere`)
    }
  })
  test(`${who} in the fan: everybody has a piece, and a point in it finds them`, () => {
    for (const wheel of [false, true]) {
      const d = fanLayout(kin, wheel ? { width: 390, height: 760, top: 72, bottom: 122, side: 8 } : room(1440, 900), wheel), pieces = (d.nodes as FanNode[]).filter((n) => n.slot?.back)
      assert.equal(pieces.length, kin.slots.length - 1)
      for (const n of pieces) { const a = (n.wedge.a0 + n.wedge.a1) / 2, r = (n.wedge.r0 + n.wedge.r1) / 2; assert.equal(pieceAt(d, d.cx - Math.cos(a) * r, d.cy - Math.sin(a) * r)?.key, n.key) }
    }
  })
  test(`${who}: names come from the shared words, and nobody is "you" or "unknown"`, () => {
    for (const p of everyone(f)) { if (p.id !== 'you') assert.equal(kin.name(p), nameFor(f, p)); for (const t of [kin.name(p), kin.word(p)]) assert.doesNotMatch(t, /\b(you|your|unknown|not known)\b/i, p.id) }
  })
  test(`${who}: reading it in order finds everybody once`, () => { const all = kin.reading.flatMap((g) => g.people.map((p) => p.id)); assert.equal(new Set(all).size, all.length); assert.equal(all.length, everyone(f).length) })
}

test('somebody with no birth year has the year they died under their name, and nobody living has one', () => {
  // Half of those who've died lose their births, and each death is as long as one gets. The page it opens on has relations under the names, so it isn't counted here.
  const site = siteOf(...[many.people, many.beside].map((l) => l.map((p, i) => (i % 2 && !p.living ? { ...p, born: null, died: { text: 'before 1662', year: 1662 } } : p) as Person)) as [Person[], Person[]]), f = buildFamily(site), kin = buildKin(f), bad: string[] = []; let died = 0
  for (const [w, h] of SIZES) for (const s of kin.slots) {
    if (!s.back || !ups(s).length) continue
    const d = treeLayout(kin, room(w, h), { focus: s.key }), wrong = faults(d); if (!d.fits || wrong.length) bad.push(`${s.key} at ${w}: ${wrong.slice(0, 3).join(' | ')}`)
    for (const n of named(d)) { const p = n.id ? f.get(n.id) : null; if (!/^Died/.test(n.label!.sub ?? '')) continue; died++; assert.equal(n.label!.sub, 'Died before 1662'); assert.ok(p && !p.living && !p.born, `${n.id}`) }
  }
  assert.ok(died > 50, `${died} labels`); assert.deepEqual(bad.slice(0, 5), [], `${bad.length} drawings`)
})
test('a parent nobody knows is no word, no dot and no gap', () => {
  const kin = families[0][2], d = treeLayout(kin, room(1440, 900)), one = kin.slots.find((s) => s.back < 3 && ups(s).length === 1)!; assert.ok(one)
  const kid = d.nodes.find((n) => n.key === one.key)!, parent = d.nodes.find((n) => n.key === ups(one)[0].key)!, link = d.links.find((l) => l.is === 'family' && l.parents.includes(parent.key))
  assert.ok(link?.is === 'family' && link.parents.length === 1)
  if (link.kids.length === 1) assert.ok(Math.abs(kid.x - parent.x) < 1.5, 'the one we know stands right over their child')
})
test('every face in a row is the same size, however small its photo is, and nobody passes the widest their owner allows', () => {
  const p = (w: number) => ({ pictures: [pic(w)] }) as Person
  assert.equal(faceSize(p(400), 40), 40); assert.equal(faceSize({ pictures: [] } as unknown as Person, 40), 0); assert.equal(faceSize(p(48), 40), 40)
  const kept = { pictures: [{ ...pic(400), max: 60 }] } as Person; assert.equal(faceSize(kept, 40), 30)
})
test('a very big brood folds away to fit, whoever in it was picked, and so do the half brothers and sisters nobody asked for', () => {
  const near = merrows.people.find((p) => p.back === 3 && p.parents.length === 2 && p.parents.every((q) => q.id))!, [dad, mum] = near.parents.map((q) => q.id!), more: Person[] = []
  const add = (id: string, parents: (string | null)[]) => { const p = { ...near, id, name: { ...near.name, full: `Bartholomew ${id} Papastathopoulos`, short: `Bartholomew ${id} Papastathopoulos` }, back: null, spouses: [], children: [], pictures: [], parents: parents.map((q, i) => ({ role: i ? 'mother' : 'father', id: q, label: 'On record' })) } as unknown as Person; more.push(p); return p }
  for (let i = 0; i < 14; i++) add(`full${i}`, [dad, mum]); for (let i = 0; i < 6; i++) { add(`his${i}`, [dad, null]); add(`hers${i}`, [null, mum]) }
  for (let i = 0; i < 9; i++) add(`kid${i}`, ['full5', null])
  const f = buildFamily(siteOf(merrows.people, [...merrows.beside, ...more])), kin = buildKin(f)
  for (const [w, h] of SIZES) { const home = treeLayout(kin, room(w, h)); for (const p of [near, ...more]) { const d = treeLayout(kin, room(w, h), { focus: placeFor(kin, home, p.id), picked: p.id }); assert.ok(d.fits, `${p.id} at ${w}`); assert.deepEqual(faults(d), [], `${p.id} at ${w}`); assert.ok(named(d).some((n) => n.id === p.id), p.id) } }
})
test('in the fan every grandparent we know has the same share, and every name stands upright inside its own piece', () => {
  for (const [who, , kin] of families) {
    const d = fanLayout(kin, room(1440, 900)), all = (d.nodes as FanNode[]).filter((n) => n.slot?.back), wide = all.filter((n) => n.slot!.back === 2).map((n) => n.wedge.a1 - n.wedge.a0), parents = new Set(all.filter((n) => n.slot!.back === 2).map((n) => n.slot!.child))
    if (parents.size === ups(kin.you).length) assert.ok(Math.max(...wide) - Math.min(...wide) < 0.001, who)
    for (const n of all) if (n.label && n.from <= 1) {
      assert.ok(!n.label.turn && n.label.size >= look.fanLeast); const x = n.x + n.label.dx!, y = n.y + n.label.dy!
      // each line by its own width, as tall as its letters are
      const L = n.label, one = (L.h * 0.86) / L.lines.length; L.lines.forEach((t, i) => { const w = textWide(t, L.size, L.face) / 2, top = y - (L.h * 0.86) / 2 + one * i; for (const sx of [-w, w]) for (const sy of [top, top + one]) assert.equal(pieceAt(d, x + sx, sy)?.key, n.key, `${n.key}'s name leaves its piece`) })
    }
  }
})
test('in the fan nobody in the first four rings goes without a name, each ring is one size, and none is bigger than the ring inside it', () => {
  for (const [who, , kin] of families) for (const [w, h] of SIZES) {
    const near = (fanLayout(kin, room(w, h)).nodes as FanNode[]).filter((n) => n.slot && n.slot.back >= 1 && n.slot.back <= 4); let last = 99
    for (const n of near) { assert.ok(n.label && n.label.lines[0], `${who}: ${n.key} at ${w}`); if (n.slot!.person.name.known) assert.equal(n.from, 1, `${who}: ${n.key} at ${w}`) }
    for (const back of [1, 2, 3, 4]) { const sizes = [...new Set(near.filter((n) => n.slot!.back === back).map((n) => n.label!.size))]; if (!sizes.length) continue; assert.equal(sizes.length, 1, `${who}: ring ${back} at ${w}`); assert.ok(sizes[0] <= last); last = sizes[0] }
  }
})
test('a phone’s wheel names only the sides, inside their own pieces, and nothing goes off the screen', () => {
  for (const [who, , kin] of families) for (const r of [{ width: 360, height: 580, top: 72, bottom: 122, side: 8 }, { width: 390, height: 752, top: 72, bottom: 122, side: 8 }, { width: 430, height: 840, top: 72, bottom: 122, side: 8 }, { width: 544, height: 326, top: 8, bottom: 8, side: 8 }]) {
    const d = fanLayout(kin, r, true), said = (d.nodes as FanNode[]).filter((n) => n.label?.lines.length)
    assert.deepEqual(said.map((n) => n.key).sort(), kin.slots.filter((s) => s.back === 2).map((s) => s.key).sort(), `${who} at ${r.width}`)
    for (const n of said) { assert.equal(n.from, 1, `${who} at ${r.width}`); assert.ok(n.label!.size >= look.fanLeast); assert.equal(pieceAt(d, n.x, n.y)?.key, n.key) }
    for (const n of d.nodes as FanNode[]) if (n.slot?.back) for (const a of [n.wedge.a0, n.wedge.a1]) { const x = d.cx - Math.cos(a) * n.wedge.r1, y = d.cy - Math.sin(a) * n.wedge.r1; assert.ok(x > 0 && x < r.width && y > r.top - 3 && y < r.height - r.bottom + 3, `${who}: ${n.key} at ${r.width}`) }
  }
})
test('who somebody is stands alone in the tree and the fan: never whose', () => {
  for (const [who, f, kin] of families) for (const p of [...f.people, ...f.beside]) assert.ok(!/^\S+’s (?:\d|great|grand|father|mother|parent|brother|sister|aunt|uncle)/.test(kin.word(p)), `${who}: ${kin.word(p)}`)
  const kin = families[0][2], near = kin.slots.find((s) => s.back === 2)!; assert.match(kin.word(near.person), /^Grand/)
})
test('a year in the tree says "about" when that’s all we know', () => {
  let some = 0
  for (const [who, f, kin] of families) for (const s of kin.slots.filter((q) => ups(q).length)) for (const n of treeLayout(kin, room(1440, 900), { focus: s.key }).nodes) {
    const p = n.id ? f.get(n.id) : null; if (!p?.born || !n.label?.sub || !/\d{4}/.test(n.label.sub)) continue
    assert.equal(n.label.sub.toLowerCase(), yearOf(p.born).toLowerCase(), `${who}: ${n.key}`); if (p.born.about) some++
  }
  assert.ok(some > 0)
})

test('on a phone the years take two lines at most, and the line down starts under the last of them', () => {
  assert.match(readFileSync(new URL('../app/src/views/tree/tree.css', import.meta.url), 'utf8'), /\.tree-sub \{ display: block; white-space: pre;/, 'they break only where the layout says')
  const guess = (p: Person): Person => ({ ...p, living: false, born: p.born && { ...p.born, text: `about ${p.born.year}` }, died: p.born && { ...p.born, year: p.born.year! + 70, text: `before ${p.born.year! + 70}` } }) as Person
  const loose = buildFamily(siteOf(many.people.map(guess), many.beside.map(guess))); let two = 0
  for (const [who, , kin] of [...families, ['a crowd nobody has exact years for', loose, buildKin(loose)] as const]) for (const w of [360, 390, 430]) for (const q of kin.slots) {
    const s = phoneLayout(kin, { width: w, top: 84, bottom: 4 }, q.key), by = new Map(s.nodes.map((n) => [n.key, n]))
    for (const n of named(s)) { const years = n.label!.sub?.split('\n') ?? []; if (years.length > 1) two++; assert.ok(years.length < 3 && years.every((t) => textWide(t, look.relation, 'plain') <= n.label!.w), `${who} at ${w}: ${n.key}`) }
    for (const l of s.links) if (l.is === 'family' && l.parents.length === 1) { const p = by.get(l.parents[0])!, foot = p.y + p.r + look.underFace + p.label!.h; for (const x of strokes(l, (k) => spotOf(by.get(k)!))) assert.ok(x.pts[0][1] >= foot, `${who} at ${w}: ${l.key}`) }
  }
  assert.ok(two > 0)
})
test('beside an open page, the tree on a phone turned sideways fits the room that’s left', () => {
  for (const [who, , kin] of families) for (const w of [360, 375, 401]) for (const q of kin.slots) { const s = phoneLayout(kin, { width: w, top: 84, bottom: 20 }, q.key); assert.ok(named(s).some((n) => n.id === q.person.id)); assert.deepEqual(faults(s).filter((x) => /edge|too close|is on/.test(x)).slice(0, 3), [], `${who}: ${q.key} at ${w}`) }
})
test('on a phone the line that’s followed leaves a couple in one piece, and no branches reach the edge', () => {
  for (const [who, , kin] of families) for (const w of [360, 390, 430]) for (const q of [null, ...kin.slots.map((x) => x.key)]) {
    const s = phoneLayout(kin, { width: w, top: 84, bottom: 4 }, q), by = new Map(s.nodes.map((n) => [n.key, spotOf(n)]))
    for (const n of s.nodes) if (n.kind === 'twig') assert.ok(n.x >= 11.9 && n.x <= w - 11.9, `${who} at ${w}: ${n.key} at ${n.x}`)
    for (const l of s.links) if (l.is === 'family' && l.parents.length === 2 && l.thin?.length === 1) {
      const all = strokes(l, (k) => by.get(k)), one = all.filter((x) => x.parent && x.kid)
      assert.equal(one.length, 1); assert.equal(one[0].kid, l.line); assert.ok(!l.thin.includes(one[0].parent!)); assert.equal(all.length, l.kids.length + 1)
    }
  }
})

test('when a page opens, whoever it’s about is clear of it, and so are Conor’s parents, or his grandparents in the fan', () => {
  for (const [who, f, kin] of families) for (const [w, h] of SIZES) {
    const free = w - 532, home = treeLayout(kin, room(w, h)), fan = fanLayout(kin, room(w, h)), clear = (x: number, n: Scene['nodes'][number]) => { const b = pressBox(n, 0); return b.x0 + x >= -0.5 && b.x1 + x <= free - look.clearOfPage + 0.5 }
    for (const p of everyone(f)) {
      if (!kin.hangs(p.id) || p.id === 'you') continue
      const s = treeLayout(kin, room(w, h), { focus: placeFor(kin, home, p.id), picked: p.id }), me = named(s).find((n) => n.id === p.id)!, end = s.nodes.find((n) => n.slot === kin.you)!
      const x = slideFor(s, { way: new Set([me.key, ...wayDown(s.links, me.key, end.key).map((l) => l.to)]), picked: p.id }, 0, free, 1); assert.ok(x <= 0 && clear(x, me), `${who} at ${w}: ${p.id}`)
      if (s.focus === me.key && s.focus !== end.key && Math.min(...named(s).map((n) => pressBox(n, 0).x0)) + x < look.fromLeft) assert.ok(me.x + x <= free / 2 + 0.5, `${who} at ${w}: ${p.id} is past the middle`)
    }
    for (const q of kin.slots.filter((s) => s.back > 0 && s.back < 5)) {
      const way = new Set<string>(); for (let c: typeof q | null = q; c; c = c.child) way.add(c.key)
      const x = slideFor(fan, { way, picked: q.person.id }, 0, free, 1); for (const n of named(fan)) if (n.id === q.person.id && way.has(n.key)) assert.ok(clear(x, n), `${who} at ${w}: ${q.key} in the fan`)
      if (q.back === 1 && f === merrows) { const t = slideFor(home, { way, picked: q.person.id }, 0, free, 1); for (const n of named(home)) if (n.slot?.back === 1) assert.ok(clear(t, n), `${who} at ${w}: ${n.key}, a parent`) }
    }
  }
})
test('a page leaves the whole fan path in sight, including unnamed pieces, at either end of every ring', () => {
  for (const [who, , kin] of families) for (const [w, h, free] of [[568, 320, 257], [667, 375, 304], [844, 390, 408], [980, 700, 448], [1280, 800, 748]]) {
    const wheel = h < 480, s = fanLayout(kin, wheel ? { width: w - 300, height: h - 80, top: 8, bottom: 8, side: 8 } : room(w, h), wheel)
    const space = { x0: 0, y0: wheel ? 62 : 80, x1: free, y1: h - 80 }
    const byKey = new Map((s.nodes as FanNode[]).map(n => [n.key, n]))
    for (const q of kin.slots) {
      const way = new Set<string>()
      for (let c: typeof q | null = q; c; c = c.child) way.add(c.key)
      const rest = wheel ? look.clearOfName : 0, preferred = slideFor(s, { way, picked: q.person.id }, rest, free, 1)
      const path = fanPath(s, way), { x, y, z } = fanBeside(path, space).fit({ x: preferred, y: 0, z: 1 })
      const why = `${who} at ${w}, ${q.key}`
      assert.ok(z > 0 && z <= 1, why)
      if (path.x1 - path.x0 <= free - 18 && path.y1 - path.y0 <= space.y1 - space.y0 - 18) assert.equal(z, 1, why)
      for (const key of way) {
        const n = byKey.get(key)!
        if (n.from <= 1) {
          const label = pressBox(n, 0)
          assert.ok(label.x0 * z + x >= 8 && label.x1 * z + x <= free - 8, why)
        }
        if (!n.slot?.back) continue
        const { a0, a1, r0, r1 } = n.wedge
        for (const r of [r0, r1]) for (let i = 0; i <= 32; i++) {
          const a = a0 + (a1 - a0) * i / 32, px = (s.cx - Math.cos(a) * r) * z + x, py = (s.cy - Math.sin(a) * r) * z + y
          assert.ok(px >= 8 && px <= free - 8 && py >= space.y0 + 8 && py <= space.y1 - 8, why)
        }
      }
    }
  }
})

test('the card in the fan never covers a name, a picture or the red edge, and stands beside a picture that’s close', () => {
  for (const [who, , kin] of families) for (const z of [1, 3]) {
    const [W, H] = [1440, 900], s = fanLayout(kin, room(W, H)), w = 235, h = 100, seen = (s.nodes as FanNode[]).filter((n) => n.label && n.from <= z)
    for (const me of s.nodes as FanNode[]) {
      if (!me.slot?.back || (z > 1 && !me.r)) continue
      const c = z > 1 ? { z, x: W / 2 - me.x * z, y: H / 2 - me.y * z } : { z, x: 0, y: 0 }, both = (n: FanNode) => { const b = onScreen(n, c); return [b.name, b.pic].filter((q) => !!q) }, way = new Set<string>(); for (let q: typeof me.slot | null = me.slot; q; q = q.child) way.add(q.key)
      const { a0, a1, r0, r1 } = me.wedge, a = (a0 + a1) / 2, m = (r0 + r1) / 2, x = (s.cx - Math.cos(a) * m) * z + c.x, y = (s.cy - Math.sin(a) * m) * z + c.y, by = both(me)[1] ?? { x0: x, x1: x, y0: y, y1: y }
      const names = seen.flatMap(both), red = redOf(s, way, z).map(([u, v]): [number, number] => [u * z + c.x, v * z + c.y])
      const [l, t] = cardSpot({ by, beside: z > 1, w, h, room: { x0: 32, x1: W - 32, y0: 88, y1: H - 32 }, names, red, slice: (u, v) => sliceAt(s, (u - c.x) / z, (v - c.y) / z), was: null })
      assert.ok(!names.some((b) => b.x0 < l + w && b.x1 > l && b.y0 < t + h && b.y1 > t), `${who}: ${me.key} at ${z}`); assert.ok(!red.some(([u, v]) => u > l && u < l + w && v > t && v < t + h), `${who}: ${me.key} at ${z}, the edge`)
    }
  }
})
test('two couples side by side stand farther apart than a couple does, and a wide join rises enough', () => {
  const kin = families[0][2], s = treeLayout(kin, room(1440, 900)), by = new Map(s.nodes.map((n) => [n.key, n])), pairs = s.links.flatMap((l) => (l.is === 'family' || l.is === 'pair' ? [l.parents] : [])).filter((p) => p.length === 2), wed = new Set(pairs.flat()), mates = new Set(pairs.map((p) => [...p].sort().join()))
  let some = 0
  for (const a of named(s)) { const b = named(s).filter((n) => Math.abs(n.y - a.y) < 1 && n.x > a.x).sort((p, q) => p.x - q.x)[0]; if (!b || !wed.has(a.key) || !wed.has(b.key) || mates.has([a.key, b.key].sort().join())) continue; some++; assert.ok(pressBox(b, 0).x0 - pressBox(a, 0).x1 >= look.couples - 1.5, `${a.key} and ${b.key}`) }
  assert.ok(some > 0)
  for (const l of s.links) if (l.is === 'twig') { const a = by.get(l.kid)!, b = by.get(l.parent)!, across = Math.abs(a.x - b.x); if (across > look.joinWide) assert.ok((a.y - b.y) / across > look.joinRise - 0.02, l.key) }
})
test('no line leads to somebody who has faded, and nothing gray is drawn under the red line', () => {
  const kin = families[0][2], s = treeLayout(kin, room(1440, 900)), by = new Map(s.nodes.map((n) => [n.key, spotOf(n)])), at = (k: string) => by.get(k), couple = s.links.find((l) => l.is === 'family' && l.parents.length === 2 && l.kids.length > 1)!
  assert.ok(couple.is === 'family'); const [a, b] = couple.parents, gone = (...who: string[]) => (k: string) => (who.includes(k) ? 0 : 1), all = strokes(couple, at)
  for (const q of all) { assert.equal(leads(couple, q, gone()), 1); assert.equal(leads(couple, q, gone(a)), q.parent === a ? 0 : 1); assert.equal(leads(couple, q, gone(couple.kids[0])), q.kid === couple.kids[0] ? 0 : 1); assert.equal(leads(couple, q, gone(a, ...couple.kids)), 0); assert.equal(leads(couple, q, gone(a, b)), 0) }
  const rest = besides(couple, a, couple.kids[0], at); assert.ok(rest.every((q) => q.parent !== a && q.kid !== couple.kids[0])); assert.equal(rest.length, couple.kids.length)
  // what's left starts where the red is straight, not in its corner
  const x = all.find((q) => q.parent === a)!.pts[1][0]; assert.equal(Math.abs(rest.find((q) => q.parent === b)!.pts[1][0] - x), look.corner); for (const q of rest) if (q.kid) assert.equal(q.pts[0][1], by.get(a)!.y + look.corner)
})
test('on a phone nobody is cut by the fade on the first screen, and the line still goes up from whoever’s under them', () => {
  for (const [who, , kin] of families) for (const [w, h, clock, gone] of [[390, 844, 0, 62], [390, 844, 47, 109], [360, 780, 0, 62], [430, 932, 59, 121], [844, 390, 0, 8]]) {
    const s = phoneLayout(kin, { width: w, top: 84 + clock, bottom: w > h ? 20 : 4 }), top = s.height - h, cut = cutRows(s, top + gone + look.waits.clear), left = named(s).filter((n) => !cut.has(n.key))
    assert.ok(!cut.has(kin.you.key)); for (const n of left) if (n.y !== s.you) assert.ok(n.y - n.r - top >= gone + look.waits.clear, `${who} at ${w}: ${n.key}`)
    // a row waits together, with its branches
    for (const n of named(s)) for (const m of named(s)) if (Math.abs(n.y - m.y) < 0.5) assert.equal(cut.has(n.key), cut.has(m.key), `${who} at ${w}: ${n.key} and ${m.key}`)
    for (const l of s.links) if (l.is === 'twig') assert.equal(cut.has(l.parent), cut.has(l.root))
    const by = new Map(s.nodes.map((n) => [n.key, spotOf(n)])), last = s.links.find((l) => l.is === 'family' && l.line && !cut.has(l.line) && l.parents.some((k) => cut.has(k)))
    if (last?.is === 'family') { const p = strokes(last, (k) => by.get(k)).filter((q) => q.kid === last.line).map((q) => parted(q, last.parents.length === 2))[0]; assert.ok(p.stays && p.on); assert.deepEqual(p.stays.at(-1)!.map(Math.round), [by.get(last.line!)!.x, by.get(last.line!)!.y - by.get(last.line!)!.up].map(Math.round)); assert.deepEqual(p.on[0], p.stays[0]); assert.ok(p.on[1][1] - top < gone, `${who} at ${w}: the line goes on up under the fade`) }
  }
})
test('on a phone, whoever was open ends up in sight, clear of the name and the bar, and nobody who was in sight moves', () => {
  // the screen, the clock, where the name's fade starts, the row of views, and how far down a row rests. The last is a phone on its side
  let moved = 0, stayed = 0, resting = 0
  for (const [who, , kin] of families) for (const [w, h, clock, head, row, rest] of [[390, 664, 0, 62, 80, 72], [390, 844, 47, 109, 114, 119], [360, 640, 0, 62, 80, 72], [430, 932, 59, 121, 114, 131], [844, 390, 0, 8, 80, 18]]) for (const line of [null, ...kin.slots.filter((s) => !ups(s).length).slice(0, 6).map((s) => s.key)]) {
    const s = phoneLayout(kin, { width: w, top: 84 + clock, bottom: w > h ? 20 : 4 }, line), floor = Math.max(0, s.height + row - h) /* the page goes on under the row */, at = { floor, high: h, head, row, rest }
    for (const n of named(s).filter((n) => n.id)) for (const top of [0, floor / 2, floor]) {
      const say = `${who} at ${w}: ${n.key} from ${Math.round(top)}`, to = bringTo(s, n.id!, { ...at, top }), end = to ?? top, cut = cutRows(s, floor + head + look.waits.clear), all = s.nodes.filter((q) => q.id === n.id && q.label), spots = all.map((q) => pressBox(q, 0))
      const wall = s.you - end > h - 40, clear = (more: number, foot: number) => spots.some((b) => b.y0 - end >= head + more && b.y1 - end <= h - row - (wall ? foot : 0))
      if (w < h) assert.ok(floor - end >= look.waits.over || all.some((q) => !cut.has(q.key)), `${say}: still waiting to come in`)
      if (to === null) { stayed++; assert.ok(clear(0, look.covers.wall), `${say}: not in sight, and nothing moved`); continue }
      moved++; assert.ok(to >= 0 && to <= Math.ceil(floor), say); if (w < h) assert.ok(clear(look.covers.head, look.covers.foot), `${say}: ends under something`)
      const rests = [...s.rests.map((y) => Math.min(floor, Math.max(0, y - rest))), floor], shows = (t: number) => (floor - t >= look.waits.over || all.some((q) => !cut.has(q.key))) && spots.some((b) => b.y0 - t >= head + look.covers.head && b.y1 - t <= h - row - (s.you - t > h - 40 ? look.covers.foot : 0))
      if (rests.some((t) => Math.abs(t - to) <= 1)) resting++; else assert.ok(!rests.some(shows), `${say}: the page would move again by itself`)
      assert.equal(bringTo(s, n.id!, { ...at, top: to }), null, `${say}: moves twice`)
    }
  }
  assert.ok(moved > 50 && stayed > 50 && resting > moved * 0.8, `${moved} moved, ${stayed} stayed, ${resting} at a rest`); assert.equal(bringTo(phoneLayout(families[0][2], { width: 390, top: 84, bottom: 4 }), 'nobody', { top: 0, floor: 900, high: 664, head: 62, row: 80, rest: 72 }), null)
})
test('nothing on the tree says how sure we are, and its lines are never broken', () => {
  for (const [who, , kin] of families) for (const q of kin.slots.slice(0, 40)) for (const n of phoneLayout(kin, { width: 390, top: 84, bottom: 4 }, q.key).nodes) if (n.label) assert.doesNotMatch(JSON.stringify([n.label.lines, n.label.sub, n.label.then]), /probably|family story|know/i, `${who}: ${n.key}`)
  for (const n of ['index.tsx', 'stage.ts', 'fan-paint.ts', 'phone.ts', 'layout.ts']) assert.doesNotMatch(readFileSync(new URL(`../app/src/views/tree/${n}`, import.meta.url), 'utf8').replace(/\/\*\*?.*?\*\//gs, ''), /Family story|Probably|setLineDash|proof/, n)
})
test('a long way down to Conor folds in the middle, and opens again', () => {
  const kin = families[1][2], far = kin.slots.find((s) => s.back === 12)!, ask = { focus: far.key }, shut = treeLayout(kin, room(1440, 900), ask), open = treeLayout(kin, room(1440, 900), { ...ask, opened: new Set(['down']) }), way = (s: Scene) => s.links.filter((l) => l.is === 'spine').length
  assert.equal(way(shut), look.fold); assert.equal(way(open), 12); assert.ok(shut.nodes.some((n) => n.kind === 'more' && /^\d+ More$/.test(n.label!.lines[0])))
})
test('a spring that’s caught and turned around keeps its speed', () => {
  const s = new Spring(0), k = tick(look.move.go, 1 / 60); s.to = 100; for (let i = 0; i < 8; i++) s.step(k)
  const v = s.v, x = s.x; assert.ok(v > 50); s.to = 0; s.step(k); assert.ok(s.x > x, 'it goes on a little before it comes back'); assert.ok(s.v < v)
  // half as many frames end in the same place
  const a = new Spring(0), b = new Spring(0); a.to = b.to = 1; for (let i = 0; i < 20; i++) a.step(tick(look.move.go, 1 / 60)); for (let i = 0; i < 10; i++) b.step(tick(look.move.go, 1 / 30)); assert.ok(Math.abs(a.x - b.x) < 1e-6)
})
test('a drawing is worked out in time for the next few frames', () => {
  const kin = buildKin(many); treeLayout(kin, room(1440, 900)); const t = performance.now(), all = kin.slots.filter((s) => ups(s).length).slice(0, 60); for (const s of all) treeLayout(kin, room(1440, 900), { focus: s.key })
  assert.ok((performance.now() - t) / all.length < 60, `${((performance.now() - t) / all.length).toFixed(0)}ms each`)
})
