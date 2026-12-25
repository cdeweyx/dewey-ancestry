// The timeline's lines, checked on a whole family: node tests/lives.mjs [site.json] [seven-lives.json]
// It prints counts only, never a name, so it can run on the real file on this Mac.
import { readFileSync } from 'node:fs'
import { buildFamily } from '../app/src/data/family.ts'
import { allLives, beside, chain, closeFamily, company, lineLabel, opensOn, pack, scaleFor, shared, together, RECENT, unsure } from '../app/src/views/timeline/lives.ts'
import { FEW, LINE, ROW } from '../app/src/views/timeline/look.ts'
import { lifespan } from '../app/src/data/words.ts'

const f = buildFamily(JSON.parse(readFileSync(process.argv[2] ?? 'build/sample/data/site.json', 'utf8')))
const all = [...f.people, ...f.beside], now = new Date().getFullYear(), { lives, lost } = allLives(f, now), at = new Map(lives.map((l) => [l.p.id, l])), bad = []
const ok = (yes, what) => { if (!yes) bad.push(what); console.log(yes ? '  ok ' : 'BAD  ', what) }

ok(lives.length + lost.length === all.length && new Set(lives.map((l) => l.p.id)).size === lives.length, `nobody missing: ${all.length} people, ${lives.length} lines, ${lost.length} nothing can place`)
ok(lives.every((l) => (l.start === 'dots') === (!l.p.living && unsure(l.p.born))), `every birth with no plain year is marked: ${lives.filter((l) => l.start === 'dots').length}`)
ok(lives.every((l) => (l.end === 'dots') === (!l.p.living && unsure(l.p.died) && now - l.to >= RECENT)), `every death with no plain year is marked: ${lives.filter((l) => l.end === 'dots').length}`)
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
// Every row anybody's press can bring up, at three widths, by the estimate the page itself uses.
for (const [name, width] of [['1440', 1250], ['1280', 1111], ['1024', 889]]) {
  const { bars } = pack(lives, scaleFor(lives, width, now, [LINE.dots + 2, 2]), LINE), bar = new Map(bars.map((b) => [b.life, b])); let n = 0, off = 0, less = 0
  for (const me of lives) for (const [only, some] of [[true, company(lives, me, FEW)], [false, closeFamily(f, at, me.p.id)]]) for (const k of [{ life: me, word: '', near: 0, only }, ...some]) { const q = beside(f, k, me.p, `${lifespan(k.life.p)}${k.word || k.life.p.living ? '' : ', Family story'}`, bar.get(k.life), width, ROW.gap, 'before'); n++; if (!q.fits) off++; if (!q.small) less++ }
  ok(!off, `${name}: ${off} of ${n} rows of words run off the page, ${less} are a name alone`)
}
const first = opensOn(lives); ok(first, `it opens on somebody, alive with ${lives.filter((l) => first && together(first, l)).length} others`)
for (const allow of ['On record', 'Probably', 'Family story']) { const c = chain(f, at, allow); console.log(`     chain, ${allow}: ${c.length} lives, back to ${c.at(-1)?.life.from}, shared ${c.slice(1).map((x) => x.shared).join(' ')}, ${c.map((x) => x.label[0]).join('')}`) }
// The chain somebody wrote down from the records is the one we show. The family file has to agree with every step of it: each person is on the line, was born when
// it says, was alive with the one before, and is linked at least as surely as it claims:  node tests/lives.mjs site.json stories/finished/seven-lives.json
if (process.argv[3]) {
  const d = JSON.parse(readFileSync(process.argv[3], 'utf8')), year = (v) => Number(/\d{4}/.exec(String(v))?.[0]), direct = new Set(f.people.map((p) => p.id))
  const ORDER = ['On record', 'Probably', 'In the family tree', 'Family story', "We don't know"]
  for (const [allow, people] of [['Probably', d.people], ['On record', d.on_record_chain.people]]) {
    const off = people.flatMap((p, i) => {
      const l = at.get(p.id), why = !l || !direct.has(p.id) ? 'not on the line' : Math.abs(l.from - year(p.born)) > 1 ? 'another birth year' : i && !(at.has(people[i - 1].id) && shared(at.get(people[i - 1].id), l) > 0) ? 'not alive with the one before' : ORDER.indexOf(lineLabel(f, p.id)) > ORDER.indexOf(allow) ? 'a weaker link' : ''
      return why ? [`${p.id} ${why}`] : []
    })
    ok(!off.length, `${allow}: the family file agrees with every step of the written ${people.length}${off.length ? `, but not ${off.join(', ')}` : ''}`)
  }
}
console.log(bad.length ? `${bad.length} wrong` : 'all right'); process.exit(bad.length ? 1 : 0)
