// The timeline's lines, checked on a whole family: node tests/lives.mjs [site.json] [seven-lives.json]
// It prints counts only, never a name, so it can run on the real file on this Mac.
import { readFileSync } from 'node:fs'
import { buildFamily } from '../app/src/data/family.ts'
import { allLives, chain, closeFamily, lineLabel, opensOn, pack, scaleFor, shared, together, RECENT, unsure } from '../app/src/views/timeline/lives.ts'

const f = buildFamily(JSON.parse(readFileSync(process.argv[2] ?? 'build/sample/data/site.json', 'utf8')))
const all = [...f.people, ...f.beside], now = new Date().getFullYear(), { lives, lost } = allLives(f, now), at = new Map(lives.map((l) => [l.p.id, l])), bad = []
const ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

ok(lives.length + lost.length === all.length && new Set(lives.map((l) => l.p.id)).size === lives.length, `nobody missing: ${all.length} people, ${lives.length} lines, ${lost.length} nothing can place`)
ok(lives.every((l) => (l.start === 'dots') === (!l.p.living && unsure(l.p.born))), `every birth we aren't sure of is marked: ${lives.filter((l) => l.start === 'dots').length}`)
ok(lives.every((l) => (l.end === 'dots') === (!l.p.living && unsure(l.p.died) && now - l.to >= RECENT)), `every death we aren't sure of is marked: ${lives.filter((l) => l.end === 'dots').length}`)
ok(lives.every((l) => (l.end === 'today') === l.p.living && Number.isFinite(l.from) && l.from <= l.to && l.to <= now), 'every line runs forward, and only the living reach today')
ok(lives.every((l) => (unsure(l.p.born) || l.from === l.p.born.year) && (l.p.living || unsure(l.p.died) || l.to === l.p.died.year)), 'a year we know is exactly where it should be')
ok(lives.every((l) => !l.p.living || (l.start === 'known' && l.end === 'today' && !l.guess)), `nobody living has a line in dots: ${lives.filter((l) => l.p.living).length}`)
console.log(`     drawn only in dots: ${lives.filter((l) => l.guess).length}`)

for (const [name, width, k] of [['1440', 1360, { dots: 11, gap: 4, least: 3 }], ['1280', 1200, { dots: 11, gap: 4, least: 3 }], ['phone', 358, { dots: 7, gap: 2, least: 2 }]]) {
  const s = scaleFor(lives, width, now, [12, 0]), t = performance.now(), { bars, rows } = pack(lives, s, k), took = performance.now() - t
  let hit = 0
  for (let i = 0; i < bars.length; i++) for (let j = i + 1; j < bars.length; j++) if (bars[i].row === bars[j].row && bars[i].a < bars[j].z + k.gap - 1e-6 && bars[j].a < bars[i].z + k.gap - 1e-6) hit++
  ok(!hit && bars.length === lives.length, `${name}: ${rows} rows, ${hit} lines touching, ${s.perYear.toFixed(2)}px a year from ${s.first}, ${took.toFixed(1)} ms`)
  ok(bars.every((b) => b.a >= -1e-6 && b.z <= width + k.dots + 1e-6), `${name}: every line is inside the page`)
}
const fam = lives.map((l) => closeFamily(f, at, l.p.id).length).sort((a, b) => a - b), q = (n) => fam[Math.floor((fam.length - 1) * n)]
console.log(`     close family: half have ${q(0.5)} or fewer, nine in ten ${q(0.9)}, the most ${q(1)}`)
const first = opensOn(lives); ok(first, `it opens on somebody, alive with ${lives.filter((l) => first && together(first, l)).length} others`)
for (const allow of ['On record', 'Probably', 'Family story']) { const c = chain(f, at, allow); console.log(`     chain, ${allow}: ${c.length} lives, back to ${c.at(-1)?.life.from}, shared ${c.slice(1).map((x) => x.shared).join(' ')}, ${c.map((x) => x.label[0]).join('')}`) }
// The chain somebody wrote down from the records, and the one worked out from the family file, should be the same people. Until the family file has the
// years that were read for it, they can't be, so this waits for them:  node tests/lives.mjs site.json stories/finished/seven-lives.json
if (process.argv[3]) {
  const d = JSON.parse(readFileSync(process.argv[3], 'utf8')), year = (v) => Number(/\d{4}/.exec(String(v))?.[0])
  const both = [['Probably', d.people], ['On record', d.on_record_chain.people]]
  const behind = [...new Set(both.flatMap(([, people]) => people).filter((p) => Math.abs((at.get(p.id)?.from ?? 0) - year(p.born)) > 1).map((p) => p.id))]
  const ORDER = ['On record', 'Probably', 'In the family tree', 'Family story', "We don't know"], direct = new Set(f.people.map((p) => p.id))
  for (const [allow, people] of both) {
    const apart = people.flatMap((p, i) => (i && !(at.has(p.id) && shared(at.get(people[i - 1].id), at.get(p.id)) > 0) ? [p.id] : [])), off = people.filter((p) => !direct.has(p.id) || ORDER.indexOf(lineLabel(f, p.id)) > ORDER.indexOf(allow)).map((p) => p.id)
    ok(!apart.length && !off.length && !behind.length, `${allow}: the family file agrees with the written ${people.length}, each on the line and alive with the next${[...apart, ...off, ...behind].length ? `, but not ${[...apart, ...off, ...behind].join(', ')}` : ''}`)
    const same = chain(f, at, allow).map((x) => x.life.p.id).join() === people.map((p) => p.id).join()
    if (behind.length && !same) console.log(`wait  ${allow}: not the same lives yet, and the family file still has another birth year for ${behind.join(', ')}`)
    else ok(same, `${allow}: worked out and written down are the same ${people.length} lives`)
  }
}
console.log(bad.length ? `${bad.length} wrong` : 'all right'); process.exit(bad.length ? 1 : 0)
