// Looks through a finished build for held-back pictures, and for our own notes, paths and chat names.
//   node host/check-folder.mjs <built site> <data folder>
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { pageOf, whichPages } from '../tools/artifacts/which-pages.mjs'
const [, , SITE, DATA] = process.argv
const wrong = [], warn = []
const finds = JSON.parse(readFileSync(path.join(DATA, 'finds/finds.json'), 'utf8'))
const read = (f, d) => (existsSync(path.join(DATA, f)) ? JSON.parse(readFileSync(path.join(DATA, f), 'utf8')) : d)
// A section's pages each have a mark of their own. Whole pages are what a cut-down or covered picture came from: they never go up, unless the picture we show is the whole page.
const scans = (finds.sections ?? []).flatMap((x) => [...(x.named ?? []), ...(x.census?.pages ?? [])].filter((y) => y.file).map((y) => ({ ...y, stay: x.where !== 'hosted too' || y.where !== 'hosted too' })))
const whole = [...read('finds/whole-pages.json', { items: [] }).items.filter((x) => x.status !== 'ready' && !x.alreadyWhole).flatMap((x) => x.pages.map((p) => ({ id: x.id, file: p.file }))), ...(read('site-content/keep-off.json', {}).never ?? []).map((file) => ({ id: path.basename(file), file }))]
// The list lives with the family's data, since its ids say something about them. Anything marked for this Mac only counts too.
const HELD = [...new Set([...JSON.parse(readFileSync(path.join(DATA, 'site-content/held-back.json'), 'utf8')).held, ...[...finds.items.filter((x) => x.hosting || x.where !== 'hosted too'), ...scans.filter((x) => x.stay)].map((x) => x.id)])]
const walk = (d) => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? walk(f) : [f] })
const files = walk(SITE), rel = (f) => path.relative(SITE, f)

// 1. The held-back finds, by id, by the exact file, and by how the picture looks at any size.
const held = [...finds.items, ...scans].filter((x) => HELD.includes(x.id))
const missing = HELD.filter((id) => !held.some((x) => x.id === id)); if (missing.length) warn.push(`Not in the finds list any more: ${missing.join(', ')}`)
const print = async (f) => { const d = await sharp(f, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().resize(17, 16, { fit: 'fill' }).raw().toBuffer(); let s = ''; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) s += d[y * 17 + x] > d[y * 17 + x + 1] ? '1' : '0'; return s }
const apart = (a, b) => { let n = 0; for (let i = 0; i < 256; i++) if (a[i] !== b[i]) n++; return n }
const sources = []
for (const x of held) for (const k of ['file', 'face']) if (typeof x[k] === 'string') { const f = path.join(DATA, 'finds', x[k]); if (existsSync(f)) sources.push({ id: x.id, hash: createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 16), look: await print(f) }); else wrong.push(`Can't find the held-back picture to compare: ${x.id}`) }
// Whole pages by their bytes and the name a build would give them. Not by how they look, since the covered one looks nearly the same.
for (const x of whole) if (!existsSync(path.join(DATA, x.file))) warn.push(`Can't find the whole page behind ${x.id}: ${x.file}`)
const pages = new Map(whole.filter((x) => existsSync(path.join(DATA, x.file))).map((x) => [createHash('sha256').update(readFileSync(path.join(DATA, x.file))).digest('hex'), x.id]))
const pictures = files.filter((f) => /\.(webp|jpe?g|png|avif)$/i.test(f)); let closest = 256, at = 0
await Promise.all(Array.from({ length: 4 }, async () => { while (at < pictures.length) {
  const f = pictures[at++], s = sources.find((s) => path.basename(f).startsWith(s.hash)); if (s) wrong.push(`Held-back picture ${s.id}: ${rel(f)}`)
  const sum = createHash('sha256').update(readFileSync(f)).digest('hex'); for (const [h, id] of pages) if (h === sum || path.basename(f).startsWith(h.slice(0, 16))) wrong.push(`The whole page behind ${id}: ${rel(f)}`)
  const look = await print(f); for (const s of sources) { const n = apart(look, s.look); closest = Math.min(closest, n); if (n < 40) wrong.push(`Looks like held-back ${s.id} (${n} of 256 apart): ${rel(f)}`) }
  const m = await sharp(f).metadata(); if (m.exif || m.xmp || m.iptc) warn.push(`Camera or author details inside ${rel(f)}`)
} }))

// The small record prints are cut from finds, so look for any made from a held-back one.
const index = path.join(DATA, 'parts/records/index.json')
if (existsSync(index)) { const inSite = new Set(files.filter((f) => /parts\/records/.test(f)).map((f) => createHash('sha256').update(readFileSync(f)).digest('hex')))
  for (const r of Object.values(JSON.parse(readFileSync(index, 'utf8')))) { const f = path.join(DATA, 'parts/records', path.basename(r.file)); if (HELD.includes(r.find) && existsSync(f) && inSite.has(createHash('sha256').update(readFileSync(f)).digest('hex'))) wrong.push(`A record print made from held-back ${r.find}: ${path.basename(f)}`) } }

// The whole pages in Artifacts. Each file has to be a page somebody looked at and passed, by its contents: the page is found again in the
// data folder, its bytes give the name, and what's in the picture is compared with it (its own page is under 4 of 255 apart, another one over 20). Every page on the list has to be here, and nothing else.
const wall = readdirSync(path.join(SITE, 'parts')).find((n) => /^view_artifacts-/.test(n))
if (wall) {
  const passed = read('parts/views/artifacts-passed.json', {}), sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 12), at = path.join(SITE, 'parts', wall)
  const list = read('finds/whole-pages.json', { items: [] }).items, allowed = new Map(), source = new Map()
  for (const x of whichPages(finds.items, list)) { const f = path.join(DATA, pageOf(x).file); if (!existsSync(f)) { wrong.push(`Can't find the page ${x.id} was passed for`); continue } const h = sha(f); if (passed[x.id] === h) { allowed.set(x.id, h); source.set(h, f) } }
  const index = JSON.parse(readFileSync(path.join(at, 'index.json'), 'utf8')).pages, here = new Set(), size = async (f) => sharp(f, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().resize(96, 96, { fit: 'fill' }).blur(1).raw().toBuffer()
  for (const id of Object.keys(index)) if (!allowed.has(id)) wrong.push(`The whole page of ${id} is in Artifacts, and it isn't on the list of passed pages`)
  for (const id of allowed.keys()) if (!index[id]) wrong.push(`The whole page of ${id} was passed and isn't in Artifacts`)
  for (const [id, x] of Object.entries(index)) for (const y of x.sizes) if (!y.src.startsWith(`${allowed.get(id)}-`)) wrong.push(`${id} points at a page that isn't its own: ${y.src}`)
  const looks = new Map(await Promise.all([...source].map(async ([h, f]) => [h, await size(f)]))), told = new Set(Object.values(index).flatMap((x) => x.sizes.map((y) => y.src))); let furthest = 0
  // Any other page, whatever it's called here, that stays on this Mac.
  const stay = [...new Set(list.flatMap((x) => [...(x.pages ?? []).map((p) => p.file), ...(x.online?.file ? [x.online.file] : [])]))].map((f) => path.join(DATA, f)).filter((f) => existsSync(f) && !source.has(sha(f)))
  const away = await Promise.all(stay.map(async (f) => [path.basename(f), await size(f)])), mean = (a) => a.reduce((n, v) => n + v, 0) / a.length
  // Making a gray scan into a web picture can lighten it all over, so only the difference beyond that counts.
  const off = (a, b) => { const by = mean(a) - mean(b); let n = 0; for (let i = 0; i < a.length; i++) n += Math.abs(a[i] - b[i] - by); return n / a.length }
  for (const n of readdirSync(at)) {
    if (n === 'index.json' || n === 'hosted-ok') continue
    const h = n.split('-')[0], f = path.join(at, n); here.add(h)
    if (!looks.has(h) || !told.has(n)) { wrong.push(`A picture in Artifacts that isn't a passed page: ${n}`); continue }
    const look = await size(f), mine = off(look, looks.get(h)); furthest = Math.max(furthest, mine)
    if (mine > 8) wrong.push(`${n} has a passed page's name and doesn't show that page (${mine.toFixed(1)})`)
    // A covered copy looks nearly the same as the page it was made from, so the nearer of the two has to be the passed one.
    const [near] = away.map(([name, other]) => [off(look, other), name]).sort((a, b) => a[0] - b[0]); if (near && near[0] < mine) wrong.push(`${n} looks more like a page that stays on this Mac: ${near[1]}`)
  }
  for (const h of source.keys()) if (!here.has(h)) wrong.push(`A passed page has no picture in Artifacts: ${h}`)
  console.log(`whole pages in Artifacts: ${Object.keys(index).length} records on ${here.size} pages, ${allowed.size} on the list. Each picture matched its page, at most ${furthest.toFixed(2)} of 255 apart, and was compared with ${away.length} pages that stay.`)
}

// 2. Our own words, in every readable file.
const OURS = [/\/Users\/|cdewey|\.nosync|dewey-ancestry-data|\.context\/|~\/|file:\/\//i, /conductor|worktree|\bsubagent|\bclaude\b|\banthropic\b|\blinear\.app|\bANC-\d/i, /Build The Site|Find Family Pictures|Redesign The|Set Up Linear|Plan The Hosting|Family Photos\b|\bthe Lead\b/i, /this Mac|on the Mac|keep it here|before sharing|not for hosting|"hosting"|hosted too/i, /finds\.json|family\.json|keep-off|\bTODO\b|\bFIXME\b|localhost|127\.0\.0\.1/i, /[\w.+-]+@[\w-]+\.\w{2,}/, /\b\d{3}-\d{2}-\d{4}\b/]
for (const f of files) {
  if (/(^|\/)\.|\.map$|\.(md|py|sh|log|bak|orig)$/i.test(rel(f))) wrong.push(`A file that shouldn't go up: ${rel(f)}`)
  if (!/\.(js|mjs|json|html|css|svg|txt|webmanifest)$/i.test(f)) continue
  let t = readFileSync(f, 'utf8')
  if (rel(f) === 'fonts/OFL.txt') t = t.replace('chemoelectric@chemoelectric.org', '') // the type designer's own public notice, which the font's license says to keep
  for (const id of HELD) if (new RegExp(`(?<![\\w-])${id}(?![\\w-])`).test(t)) wrong.push(`The id of a held-back find, ${id}, is in ${rel(f)}`)
  for (const re of OURS) { const all = [...t.matchAll(new RegExp(re, re.flags + 'g'))]; if (all.length) (/^assets\//.test(rel(f)) && /this Mac|localhost|127/.test(all[0][0]) ? warn : wrong).push(`${all.length} × "${all[0][0]}" in ${rel(f)}: …${t.slice(Math.max(0, all[0].index - 60), all[0].index + 60).replace(/\s+/g, ' ')}…`) }
}
const site = JSON.parse(readFileSync(path.join(SITE, 'data/site.json'), 'utf8')); if (site.hosted !== true) warn.push('This build isn’t marked as hosted')
const people = [...site.people, ...site.relatives]
// Every picture the site names, against every mark. A picture with no mark at all counts as one that stays.
const listed = [...new Map(people.flatMap((p) => [...p.pictures.map((x) => [x.id, 'find']), ...(p.sections ?? []).flatMap((x) => [...x.named.flatMap((n) => n.scan ?? []), ...(x.census?.pages ?? [])]).map((x) => [x.id, 'scan'])]))]
const may = new Set([...finds.items.filter((x) => x.where === 'hosted too' && !x.hosting), ...scans.filter((x) => !x.stay)].map((x) => x.id))
const own = listed.filter(([id]) => /^(face|with|more|page)-/.test(id)), marked = listed.filter(([id]) => !own.some(([o]) => o === id))
// One record cut into a line for each person carries their id after its own.
const root = (id) => (may.has(id) ? id : id.replace(/-(p\d+|you|living-\d+)$/, ''))
for (const [id] of marked) if (!may.has(root(id))) wrong.push(`${id} is in the site, and nothing says it may go up`)
const n = (all, up) => `${all.filter(up).length} go up, ${all.filter((x) => !up(x)).length} stay`
console.log(`finds: ${n(finds.items, (x) => may.has(x.id) && !HELD.includes(x.id))}. scans in sections: ${n(scans, (x) => !x.stay)}. whole pages that stay: ${pages.size}, of ${whole.length} listed.`)
console.log(`in the site: ${marked.filter(([, k]) => k === 'find').length} finds, ${marked.filter(([, k]) => k === 'scan').length} scans, ${own.length} of the family's own photos and pages. Marked to go up and not there: ${[...may].filter((id) => !listed.some(([x]) => root(x) === id)).join(', ') || 'none'}`)
if (process.argv.includes('--list')) for (const [id, k] of listed.sort()) console.log(' ', k, id)
console.log(`${files.length} files, ${(files.reduce((n, f) => n + statSync(f).size, 0) / 1e6).toFixed(1)} MB, largest ${(Math.max(...files.map((f) => statSync(f).size)) / 1e6).toFixed(2)} MB. ${people.length} people, ${new Set(people.flatMap((p) => p.pictures.map((x) => x.id))).size} pictures. Compared ${pictures.length} pictures with ${sources.length} held back; the closest was ${closest} of 256 apart.`)
for (const w of warn) console.log('note ', w); for (const w of wrong.sort()) console.log('WRONG', w)
process.exit(wrong.length ? 1 : 0)
