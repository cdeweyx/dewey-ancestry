// Whole record pages: only the ones cleared to go up may be in a finished build, under any name and at any size.
//   node check-pages.mjs <built site> <data folder> <a folder with sharp installed>
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
const [, , SITE, DATA, REPO] = process.argv
const sharp = createRequire(path.join(REPO, 'package.json'))('sharp'); sharp.concurrency(1)
const wrong = [], note = [], unmarked = [], json = (f, d) => (existsSync(path.join(DATA, f)) ? JSON.parse(readFileSync(path.join(DATA, f), 'utf8')) : d)
const finds = json('finds/finds.json'), list = json('finds/whole-pages.json').items, family = json('family/family.json')
const mark = new Map([...finds.items.map((x) => [x.id, x.where === 'hosted too' && !x.hosting]), ...(finds.sections ?? []).flatMap((s) => [...(s.named ?? []), ...(s.census?.pages ?? [])].map((y) => [y.id, s.where === 'hosted too' && y.where === 'hosted too' && !s.hosting]))])
const sum = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')

// What may go up, and what may not. Anything not plainly cleared stays.
const may = new Map(), held = new Map(), covers = [], add = (m, id, f, why) => { const at = path.join(DATA, f); if (!existsSync(at)) return note.push(`Can't find ${f}, for ${id}`); const h = sum(at); if (!m.has(h)) m.set(h, { id, at, why }) }
let ready = 0, online = 0
for (const x of list) {
  const pages = (x.pages ?? []).map((p) => p.file)
  if (x.status === 'ready' && mark.get(x.id) === true) { ready++; for (const f of pages) add(may, x.id, f, 'ready page') }
  else for (const f of pages) add(held, x.id, f, x.status === 'ready' ? 'its find stays on this Mac' : x.status)
  if (x.status !== 'ready' && x.online?.go === true) { if (mark.get(x.id) !== true) { wrong.push(`${x.id} has a covered page to go up, but its find stays`); continue } online++; add(may, x.id, x.online.file, 'covered page'); covers.push({ id: x.id, hash: sum(path.join(DATA, x.online.file)), boxes: x.online.covered ?? [], from: pages.map((f) => path.join(DATA, f)) }) }
}
for (const f of json('site-content/keep-off.json', {}).never ?? []) add(held, path.basename(f), f, 'never')
for (const x of finds.items) for (const k of ['file', 'face']) if (typeof x[k] === 'string') add(mark.get(x.id) ? may : held, x.id, path.join('finds', x[k]), mark.get(x.id) ? 'find' : 'its find stays on this Mac')
for (const s of finds.sections ?? []) for (const y of [...(s.named ?? []), ...(s.census?.pages ?? [])]) if (y.file) add(mark.get(y.id) ? may : held, y.id, path.join('finds', y.file), mark.get(y.id) ? 'scan' : 'its scan stays on this Mac')
for (const p of [...family.people, ...(family.relatives ?? [])]) for (const x of [p.photo, ...(p.photo?.more ?? []), ...(p.pages ?? [])]) for (const k of ['file', 'full', 'together']) if (typeof x?.[k] === 'string') { const w = x.where ?? p.photo?.where; if (!w) unmarked.push(path.join(DATA, 'family', x[k])); else add(w === 'hosted too' ? may : held, p.id, path.join('family', x[k]), 'family picture') }
// The same file can be both, when two finds share a page. Holding it wins.
for (const [h, x] of held) if (may.has(h)) { note.push(`${path.relative(DATA, x.at)} is held for ${x.id} (${x.why}) and cleared for ${may.get(h).id} (${may.get(h).why}). Treated as held`); may.delete(h) }

// How a picture looks, in 48 by 48 greys, and how alike two of them are: 1 is the same picture.
const look = async (f) => { const d = await sharp(f, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().resize(48, 48, { fit: 'fill' }).raw().toBuffer(); let m = 0; for (const v of d) m += v / d.length; let s = 0; const o = Float32Array.from(d, (v) => v - m); for (const v of o) s += v * v; s = Math.sqrt(s) || 1; return o.map((v) => v / s) }
const alike = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s }
/** A picture against its own source, both at the picture's size, so thin writing blurs the same way in both. */
const same = async (f, src) => { const { width, height } = await sharp(f).metadata(), k = Math.min(1, 480 / width), size = [Math.max(8, Math.round(width * k)), Math.max(8, Math.round(height * k)), { fit: 'fill' }]
  const grey = async (x) => { const d = await sharp(x, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().resize(...size).raw().toBuffer(); let m = 0, q = 0; for (const v of d) m += v / d.length; const o = Float32Array.from(d, (v) => v - m); for (const v of o) q += v * v; q = Math.sqrt(q) || 1; return o.map((v) => v / q) }
  return alike(...(await Promise.all([grey(f), grey(src)]))) }
const pool = async (all, f, n = process.env.PART ? 1 : 2) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < all.length) await f(all[i++]) })) }
const pages = [...held].filter(([, x]) => /\.(jpe?g|png|webp|tiff?|avif)$/i.test(x.at))
if (!process.env.PART) await pool(pages, async ([, x]) => { x.look = await look(x.at) })

// A copy with its edges trimmed, or turned on its side: slide a window over the page and keep the best match.
const N = 16, unit = (o) => { let m = 0, q = 0; for (const v of o) m += v / o.length; for (let i = 0; i < o.length; i++) { o[i] -= m; q += o[i] * o[i] } q = Math.sqrt(q) || 1; for (let i = 0; i < o.length; i++) o[i] /= q; return o }
const sheet = async (f, turn) => { const { data, info } = await sharp(await sharp(f, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().resize(384, 384, { fit: 'inside' }).toBuffer()).rotate(turn).greyscale().raw().toBuffer({ resolveWithObject: true }), { width: W, height: H } = info, I = new Float64Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += data[(y * W + x) * info.channels]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + r } return { W, H, I } }
const view = ({ W, H, I }, l, t, w, h, n) => { const o = new Float32Array(n * n), X = Array.from({ length: n + 1 }, (_, i) => Math.min(W, Math.round(l + (w * i) / n))), Y = Array.from({ length: n + 1 }, (_, i) => Math.min(H, Math.round(t + (h * i) / n)) * (W + 1)); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] = (I[Y[y + 1] + X[x + 1]] - I[Y[y] + X[x + 1]] - I[Y[y + 1] + X[x]] + I[Y[y] + X[x]]) / Math.max(1, (X[x + 1] - X[x]) * (Y[y + 1] - Y[y]) / (W + 1)); return unit(o) }
// Then only the fine detail counts, so two pictures that share a soft shape don't pass for each other.
const fine = (v, n) => { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let m = 0, c = 0; for (let j = Math.max(0, y - 2); j <= Math.min(n - 1, y + 2); j++) for (let i = Math.max(0, x - 2); i <= Math.min(n - 1, x + 2); i++) { m += v[j * n + i]; c++ } o[y * n + x] = v[y * n + x] - m / c } return unit(o) }
const within = (s, p) => { // the best window of page s for picture p, from the whole page down to 70% of its width or height
  const fits = (l, t, w, h) => l >= 0 && t >= 0 && l + w <= s.W + 1 && t + h <= s.H + 1, starts = []
  const full = Math.min(s.W, s.H * p.ratio), step = Math.max(s.W, s.H) * 0.03
  for (let k = 1; k >= 0.7; k -= 0.04) { const w = full * k, h = w / p.ratio; if (w * h < 0.45 * s.W * s.H) break; for (let t = 0; t <= s.H - h + 0.5; t += step) for (let l = 0; l <= s.W - w + 0.5; l += step) { const a = alike(view(s, l, t, w, h, N), p.small); if (a > 0.3) starts.push([a, l, t, w]) } }
  starts.sort((x, y) => y[0] - x[0]); let top = [0, null]
  for (const [, l0, t0, w0] of starts.slice(0, 3)) { let best = [-1, l0, t0, w0]; const at = (l, t, w) => { const h = w / p.ratio; if (!fits(l, t, w, h)) return; const a = alike(view(s, l, t, w, h, 48), p.big); if (a > best[0]) best = [a, l, t, w] }
    at(l0, t0, w0); for (let d = step / 2; d >= 0.5; d /= 2) for (let go = 0; go < 4; go++) { const [was, a, b, c] = best; for (const x of [-d, 0, d]) for (const y of [-d, 0, d]) for (const z of [-d, 0, d]) at(a + x, b + y, c + z); if (best[0] === was) break; if (best[0] < 0.5 && d < step / 4) break }
    if (best[0] > 0.6) { const a = alike(fine(view(s, best[1], best[2], best[3], best[3] / p.ratio, 64), 64), p.fine); if (a > top[0]) top = [a, [best[1] / s.W, best[2] / s.H, best[3] / s.W, best[3] / p.ratio / s.H]] } }
  return top }

// Shrunk that far, a thin strip of print is only "a line of print", and every such line looks alike. So whatever is flagged is looked at again at
// a size where the letters show: the two are laid over each other, at a few sizes and places, and their ink has to agree. The same ink gives 0.7 or more, other words under 0.4.
const ink = async (img, w, h) => { const g = await sharp(await img.resize(w, h, { fit: 'fill' }).greyscale().toBuffer()).greyscale().raw().toBuffer(), b = await sharp(g, { raw: { width: w, height: h, channels: 1 } }).blur(3).greyscale().raw().toBuffer(); return Float32Array.from(g, (v, i) => v - b[i]) }
const reallyIs = async (page, turn, [l, t, w, h], p) => {
  const flat = (f, r = 0) => sharp(f, { limitInputPixels: false }).rotate().flatten({ background: '#fff' }).greyscale().toBuffer().then((b) => sharp(b, { limitInputPixels: false }).rotate(r).greyscale().toBuffer())
  const P = await flat(p.f), F = await flat(page, turn), { width: W, height: H } = await sharp(F, { limitInputPixels: false }).metadata(), k = Math.min(1, Math.sqrt(60000 * p.ratio) / (await sharp(P).metadata()).width), pw = Math.round((await sharp(P).metadata()).width * k), ph = Math.max(12, Math.round(pw / p.ratio)), a = await ink(sharp(P), pw, ph); let best = 0
  for (const z of [0.96, 0.98, 1, 1.02, 1.04]) {
    const cw = w * W * z, ch = h * H * z, mx = Math.max(4 / pw, 0.03) * cw, my = Math.max(4 / ph, 0.03) * ch, cx = (l + w / 2) * W, cy = (t + h / 2) * H
    const x0 = Math.max(0, Math.round(cx - cw / 2 - mx)), y0 = Math.max(0, Math.round(cy - ch / 2 - my)), x1 = Math.min(W, Math.round(cx + cw / 2 + mx)), y1 = Math.min(H, Math.round(cy + ch / 2 + my)), bw = Math.round(((x1 - x0) * pw) / cw), bh = Math.round(((y1 - y0) * ph) / ch); if (x1 - x0 < 8 || y1 - y0 < 8) continue
    const b = await ink(sharp(F, { limitInputPixels: false }).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 }), bw, bh), ow = Math.min(pw, bw), oh = Math.min(ph, bh)
    for (let dy = 0; dy <= bh - oh; dy++) for (let dx = 0; dx <= bw - ow; dx++) { let ab = 0, aa = 0, bb = 0; for (let y = 0; y < oh; y++) { const i = y * pw, j = (y + dy) * bw + dx; for (let x = 0; x < ow; x++) { const u = a[i + x], v = b[j + x]; ab += u * v; aa += u * u; bb += v * v } } best = Math.max(best, ab / (Math.sqrt(aa * bb) || 1)) }
  }
  return best }
// Two helpers slide the windows, half of the held pages each. They get the list of pictures from the first run, so nothing is looked at twice.
const LIMIT = 0.7, ready48 = async (p) => { const s = await sheet(p.f, 0); p.small = view(s, 0, 0, s.W, s.H, N); p.big = view(s, 0, 0, s.W, s.H, 48); p.fine = fine(view(s, 0, 0, s.W, s.H, 64), 64) }
if (process.env.PART) {
  const kinds = JSON.parse(readFileSync(0, 'utf8')), hits = []; for (const p of kinds) await ready48(p)
  for (const [, x] of pages.filter((_, i) => i % 2 === Number(process.env.PART))) { const top = new Map(); for (const turn of [0, 90, 180, 270]) { const s = await sheet(x.at, turn); for (const p of kinds) { const [a, at] = within(s, p); if (a > (top.get(p)?.[0] ?? 0)) top.set(p, [a, at, turn]) } } for (const [p, [a, at, turn]] of top) hits.push([a, p.rel, x.id, x.why, a > LIMIT ? await reallyIs(x.at, turn, at, p) : null]) }
  process.stdout.write(JSON.stringify(hits), () => process.exit(0)); await new Promise(() => {})
}
const walk = (d) => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? walk(f) : [f] })
const site = walk(SITE), pictures = [], short = new Map([...may].map(([h, x]) => [h.slice(0, 12), x])), shortHeld = new Map([...held].map(([h, x]) => [h.slice(0, 12), x]))
for (const f of site) { // by contents and by name, for every file whatever it's called
  const h = sum(f), name = /[0-9a-f]{12,}/.exec(path.basename(f))?.[0].slice(0, 12), b = readFileSync(f).subarray(0, 12), x = held.get(h) ?? shortHeld.get(name)
  if (x) wrong.push(`${path.relative(SITE, f)} is a held page or picture: ${x.id} (${x.why})`)
  if ((b[0] === 0xff && b[1] === 0xd8) || b.subarray(1, 4).toString() === 'PNG' || b.subarray(8, 12).toString() === 'WEBP' || b.subarray(4, 8).toString() === 'ftyp' || /^(II\*|MM\0)/.test(b.toString('latin1')) || b.subarray(0, 4).toString() === '%PDF') pictures.push({ f, rel: path.relative(SITE, f), from: short.get(name) })
}
if (process.env.LIST) { // for check-strips.py: what may go up, what's held, and every picture in the build that isn't named for a cleared one
  const row = ([h, x]) => ({ id: x.id, at: x.at, why: x.why, sum: h }), pic = (x) => /\.(jpe?g|png|webp|tiff?|avif)$/i.test(x.at)
  process.stdout.write(JSON.stringify({ may: [...may].map(row).filter(pic), held: [...held].map(row).filter(pic), build: pictures.map((p) => ({ at: p.f, rel: p.rel, traced: !!p.from })) })); process.exit(0) }
const other = new Map(); let traced = 0, cut = 0, closest = [0, '']
await pool(pictures, async (p) => {
  const mine = await look(p.f).catch(() => null); if (!mine) return wrong.push(`${p.rel} can't be read as a picture`)
  if (p.from) { traced++; const s = await same(p.f, p.from.at); if (s < 0.88) wrong.push(`${p.rel} isn't the picture its name says (${p.from.id}, ${s.toFixed(2)} alike)`); p.from.used = true; return }
  if (/view_artifacts/.test(p.rel)) wrong.push(`${p.rel} is in the whole pages, and its name doesn't match any cleared page`)
  cut++; p.look = mine // a face, a cut-out line or a map: made during the build, so it's compared with every held page
  for (const [, x] of pages) { const s = alike(mine, x.look); if (s > closest[0]) closest = [s, `${p.rel} and ${x.id}`]; if (s > 0.9) wrong.push(`${p.rel} looks like a held page: ${x.id} (${x.why}, ${s.toFixed(2)} alike)`) }
})
// The trimmed and turned copies, once for each different picture, since most come in several sizes.
const kinds = []; for (const p of pictures.filter((q) => q.look)) { const m = await sharp(p.f).metadata(); p.ratio = m.width / m.height; const k = kinds.find((q) => Math.abs(q.ratio / p.ratio - 1) < 0.02 && alike(q.look, p.look) > 0.995); if (!k) kinds.push(p) }
const run = (n) => new Promise((ok, no) => { const c = spawn(process.execPath, ['--single-threaded', ...process.argv.slice(1)], { env: { ...process.env, PART: String(n), UV_THREADPOOL_SIZE: '1' }, stdio: ['pipe', 'pipe', 'inherit'] }); let out = ''; c.stdout.on('data', (d) => (out += d)); c.on('close', (code) => (code === 0 ? ok(JSON.parse(out)) : no(new Error('A helper stopped early')))); c.stdin.end(JSON.stringify(kinds.map(({ f, rel, ratio }) => ({ f, rel, ratio })))) })
const parts = process.env.CORES === '1' ? [...(await run(0)), ...(await run(1))] : (await Promise.all([0, 1].map(run))).flat()
const hits = parts.sort((a, b) => b[0] - a[0]), nearTrim = hits.find((x) => x[0] <= LIMIT) ?? [0, 'none', 'none']
for (const [a, rel, id, why, real] of hits) if (a > LIMIT) (real >= 0.5 ? wrong : note).push(real >= 0.5 ? `${rel} is a held page with its edges trimmed or turned round: ${id} (${why}, ${a.toFixed(2)} alike in fine detail, ink ${real.toFixed(2)})` : `${rel} has the shape of ${id} (${a.toFixed(2)}) and not its ink (${real.toFixed(2)}, where the same page gives 0.7 or more), so it's another picture`)
// Pictures tucked inside a page, script or data file, and any kind of file I don't know.
for (const f of site) { const b = readFileSync(f); if (/\.(html|js|css|json|svg|txt|webmanifest)$/.test(f)) { for (const m of b.toString('latin1').matchAll(/data:(image\/(?!svg)[a-z]+|application\/pdf);base64,([A-Za-z0-9+/=]{4000,})/g)) wrong.push(`${path.relative(SITE, f)} has a picture inside it (${m[1]}, ${Math.round(m[2].length * 0.75 / 1024)} KB)`) } else if (!pictures.some((p) => p.f === f)) other.set(path.extname(f), (other.get(path.extname(f)) ?? 0) + 1) }
note.push(`${kinds.length} different pictures checked for trimmed and turned copies, nearest miss ${nearTrim[0].toFixed(2)} (${nearTrim[1]} and ${nearTrim[2]})`, `Files that aren't pictures or text: ${[...other].map(([k, n]) => `${n} ${k || 'with no ending'}`).join(', ') || 'none'}`)
const marks = new Set(unmarked.filter(existsSync).map((f) => sum(f).slice(0, 12))), bare = new Set(pictures.map((p) => /[0-9a-f]{12,}/.exec(path.basename(p.f))?.[0].slice(0, 12)).filter((h) => marks.has(h))); if (marks.size) note.push(`${marks.size} family pictures have no mark for where they go, ${bare.size} of them in this build`)
// A covered page has to be covered in the build too: flat where the page itself has ink.
for (const c of covers) for (const p of pictures.filter((q) => path.basename(q.f).startsWith(c.hash.slice(0, 12)))) for (const [l, t, w, h] of c.boxes) {
  const { width: W, height: H } = await sharp(p.f).metadata(), box = { left: Math.ceil(l * W) + 2, top: Math.ceil(t * H) + 2, width: Math.max(2, Math.floor(w * W) - 4), height: Math.max(2, Math.floor(h * H) - 4) }
  const s = await sharp(await sharp(p.f).extract(box).greyscale().toBuffer()).stats(); if (s.channels[0].stdev > 6) wrong.push(`${p.rel}: the covered part of ${c.id} isn't flat (${s.channels[0].stdev.toFixed(1)})`)
}
const up = [...may.values()].filter((x) => x.used && /page/.test(x.why)).length
console.log(`may go up: ${ready} ready, ${online} covered. held: ${held.size} files. in the build: ${pictures.length} pictures, ${traced} traced to a cleared source, ${cut} made during the build. whole pages in it: ${up}. nearest of those to a held page: ${closest[0].toFixed(2)} (${closest[1]})`)
for (const x of note) console.log('note ', x); for (const x of wrong.sort()) console.log('WRONG', x); process.exit(wrong.length ? 1 : 0)
