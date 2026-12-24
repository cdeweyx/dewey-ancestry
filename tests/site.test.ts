import assert from 'node:assert/strict'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import sharp from 'sharp'
// @ts-expect-error plain scripts
import { checkFiles, realNames } from '../tools/site/check-private.mjs'
// @ts-expect-error plain scripts
import { listPictures, pack } from '../tools/site/pack.mjs'
// @ts-expect-error plain scripts
import { fingerprint, traces } from '../tools/site/verify.mjs'
// @ts-expect-error plain scripts
import { startServer } from '../server/server.mjs'
// @ts-expect-error plain scripts
import { hostedServer } from '../server/hosted.mjs'
// @ts-expect-error plain scripts
import { hashPassword } from '../server/gate.mjs'

const box = mkdtempSync(path.join(os.tmpdir(), 'dewey-test-'))
after(() => rmSync(box, { recursive: true, force: true }))
const samples = path.resolve(import.meta.dirname, '../samples')
const sample = () => JSON.parse(readFileSync(path.join(samples, 'family.json'), 'utf8'))
const dist = path.join(box, 'dist')
mkdirSync(dist)
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>x</title>')
const finds = path.join(box, 'finds')
mkdirSync(path.join(finds, 'ready'), { recursive: true })
for (const [n, c] of [['one', '#a33'], ['two', '#3a3'], ['three', '#33a']]) await sharp({ create: { width: 900, height: 700, channels: 3, background: c } }).withExif({ IFD0: { Copyright: 'camera-secret' } }).jpeg().toFile(path.join(finds, `ready/${n}.jpg`))
const item = (id: string, extra = {}) => ({ id, file: `ready/${id}.jpg`, face: `ready/${id}.jpg`, kind: 'Photo', people: ['p2'], title: id, caption: '', label: 'Probably', ...extra })
const make = (o: any = {}) => { const out = path.join(box, `out-${Math.random().toString(36).slice(2)}`); return pack({ family: sample(), finds: { items: [] }, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, ...o }).then((r: any) => ({ out, r, site: JSON.parse(readFileSync(path.join(out, 'data/site.json'), 'utf8')) })) }
const all = (d: string): string[] => readdirSync(d).flatMap((n) => { const f = path.join(d, n); return statSync(f).isDirectory() ? all(f) : [f] })

test('a label or a picture changes on the next build, and nothing is left behind', async () => {
  const a = await make({ finds: { items: [item('one'), item('two', { label: 'Not confirmed' })] } })
  const pics = (s: any) => s.site.people.find((p: any) => p.id === 'p2').pictures
  assert.deepEqual(pics(a).map((x: any) => [x.id, x.label]), [['one', 'Probably'], ['two', 'Not confirmed']])
  const b = await make({ finds: { items: [item('two')] } })
  assert.deepEqual(pics(b).map((x: any) => [x.id, x.label]), [['two', 'Probably']])
  const gone = pics(a)[0].sizes[0].src.slice(4, 20)
  assert.ok(!all(b.out).some((f) => f.includes(gone)))
  const c = await make({ finds: { items: [item('one'), item('two')] }, off: ['one'] })
  assert.deepEqual(pics(c).map((x: any) => x.id), ['two'])
})
test('picture files say nothing: no names, no camera details', async () => {
  const { out } = await make({ finds: { items: [item('one')] } })
  for (const f of all(path.join(out, 'img'))) { assert.match(path.basename(f), /^[a-f0-9]{16}-\d+\.webp$/); assert.ok(!readFileSync(f).includes('camera-secret')) }
})
test('a hosted build leaves out everything marked this Mac only', async () => {
  const items = [item('one'), item('two', { where: 'this Mac only' }), item('three', { where: 'hosted too' })]
  const { site, r } = await make({ finds: { items }, hosted: true })
  assert.deepEqual(site.people.flatMap((p: any) => p.pictures).map((x: any) => x.id), ['three'])
  assert.ok(r.leftOut >= 2)
})
test('a picture outside the ready folder stops the build', async () => {
  await assert.rejects(make({ finds: { items: [item('one', { file: '../secret.jpg' })] } }), /ready folder/)
})
test('a label we don’t use stops the build', async () => {
  const family = sample(); family.people[3].lines = [{ text: 'x', label: 'Definitely' }]
  await assert.rejects(make({ family }), /truth labels/)
})
test('somebody taken out of the family file can’t leave a trace, and the old site stays up', async () => {
  const { out } = await make()
  const known = { p777: [fingerprint('Quentin Zebulon Marsh')] }
  const family = sample(); family.people[3].lines = [{ text: 'Shared a room with Quentin Zebulon Marsh.', label: 'Family story' }]
  await assert.rejects(pack({ family, title: 'T', dirs: { photos: path.join(samples, 'pictures'), finds }, dist, out, known }), /p777/)
  assert.ok(existsSync(path.join(out, 'index.html')))
  assert.deepEqual(traces('met quentin-zebulon marsh', new Map([[fingerprint('Quentin Zebulon Marsh'), 'p777']])), ['p777'])
})
test('the family’s own portrait stays first, and a found picture of a couple replaces their cut-outs', () => {
  const person = (id: string, photo: object) => ({ id, name: { short: id }, photo })
  const people = [
    person('a', { file: 'a.jpg', caption: 'Smiling, in later years', label: 'Probably', more: [{ file: 'a2.jpg', caption: 'By the water. Thought to be A.' }] }),
    person('b', { file: 'b.jpg', caption: 'Half of a card', together: 'card.jpg', label: 'Probably' }),
    person('c', { file: 'c.jpg', caption: 'Half of a card', together: 'card.jpg', label: 'Probably' }),
  ]
  const item = (id: string, who: string[], caption: string) => ({ id, kind: 'Photo', people: who, caption, title: id, file: `ready/${id}.jpg`, label: 'Probably' })
  const all = listPictures(people, { items: [item('water', ['a'], 'By the water. Thought to be A.'), item('card', ['b', 'c'], 'The whole card')] }, { photos: '/f', finds: '/g' })
  const of = (id: string) => all.filter((x: any) => x.people.includes(id)).map((x: any) => [x.id, !!x.face])
  assert.deepEqual(of('a'), [['face-a', true], ['water', false]])
  assert.deepEqual(of('b'), [['card', true]])
  assert.deepEqual(of('c'), [['card-c', true]])
})

test('git refuses the real family: names, photos, databases and family files', () => {
  const names = new Map([[fingerprint('Quentin Zebulon Marsh'), 'p777']])
  const check = (f: string, body: string) => checkFiles([f], { names, read: () => Buffer.from(body) })
  assert.equal(check('docs/a.md', 'A plain note.').length, 0)
  assert.match(check('docs/a.md', 'About Quentin Zebulon Marsh')[0], /p777/)
  assert.ok(!check('docs/a.md', 'About Quentin Zebulon Marsh')[0].includes('Quentin'))
  assert.equal(check('docs/quentin-zebulon-marsh.md', 'x').length, 1)
  for (const f of ['a.jpg', 'x/y.png', 'tree.ged', 'tree.rmtree', 'clip.mp4']) assert.equal(check(f, 'x').length, 1, f)
  assert.ok(check('a.json', JSON.stringify({ private: true, people: [] }, null, 1)).length)
  assert.equal(realNames('/nowhere', sample()).size, 0)
})

const get = (url: string, o: http.RequestOptions = {}, body?: string) => new Promise<{ status: number; body: string; headers: http.IncomingHttpHeaders }>((ok, no) => { const r = http.request(url, o, (res) => { let s = ''; res.on('data', (c) => (s += c)); res.on('end', () => ok({ status: res.statusCode!, body: s, headers: res.headers })) }); r.on('error', no); r.end(body) })
const root = path.join(box, 'served')
mkdirSync(path.join(root, 'data'), { recursive: true })
writeFileSync(path.join(root, 'index.html'), 'the family page')
writeFileSync(path.join(root, 'data/site.json'), JSON.stringify({ hosted: true, secret: 'family data' }))
writeFileSync(path.join(box, 'outside.txt'), 'outside')

test('the Mac’s server answers this Mac only, and nothing outside its folder', async () => {
  const s = await startServer({ root, port: 0, stay: true })
  try {
    assert.equal((await get(s.url)).body, 'the family page')
    assert.equal((await get(s.url, { headers: { host: 'evil.example' } })).status, 421)
    for (const p of ['../outside.txt', '%2e%2e/outside.txt', '..%2foutside.txt', '.hidden', 'nope']) assert.equal((await get(s.url + p)).status, 404, p)
    assert.match((await get(s.url)).headers['content-security-policy'] as string, /connect-src 'self'/)
    assert.equal((await get(s.url + 'phone', { method: 'POST' })).status, 403)
  } finally { s.close() }
})
test('the server stops when the last window closes, and takes the phone with it', async () => {
  let ended = false
  const s = await startServer({ root, port: 0, grace: 60, onExit: () => (ended = true), lan: () => '127.0.0.1' })
  const phone = await s.startPhone()
  await new Promise<void>((ok) => { const r = http.get(s.url + 'alive', () => setTimeout(() => { r.destroy(); ok() }, 60)); r.on('error', () => {}) })
  await new Promise((ok) => setTimeout(ok, 400))
  assert.equal(ended, true)
  await assert.rejects(get(phone.url))
})
test('nothing loads on a phone before the password, and a wrong one is slowed down', async () => {
  const s = await startServer({ root, port: 0, stay: true, lan: () => '127.0.0.1' })
  try {
    const { url, password } = await s.startPhone()
    for (const p of ['', 'index.html', 'data/site.json', 'img/x.webp', 'anything']) { const r = await get(url + p); assert.equal(r.status, 401, p); assert.ok(!/family/.test(r.body)) }
    const form = (p: string) => get(url + 'sign-in', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } }, `password=${encodeURIComponent(p)}`)
    const ok = await form(` ${password.toUpperCase().replace(/ /g, '-')} `)
    assert.equal(ok.status, 303)
    const cookie = ok.headers['set-cookie']![0]
    assert.match(cookie, /HttpOnly; SameSite=Strict/)
    const inside = await get(url + 'data/site.json', { headers: { cookie: cookie.split(';')[0] } })
    assert.match(inside.body, /family data/); assert.equal(inside.headers['cache-control'], 'no-store')
    assert.equal((await get(url + 'phone', { headers: { cookie: cookie.split(';')[0], 'x-dewey': '1' } })).status, 404)
    for (let i = 0; i < 8; i++) assert.equal((await form('wrong')).status, 401)
    assert.equal((await form(password)).status, 429)
    s.stopPhone(); await assert.rejects(get(url))
  } finally { s.close() }
})
test('the hosted server gives nothing before the password, and refuses to run without one', async () => {
  assert.throws(() => hostedServer({ root, hash: '' }), /DEWEY_PASSWORD_HASH/)
  const mac = path.join(box, 'mac'); cpSync(root, mac, { recursive: true }); writeFileSync(path.join(mac, 'data/site.json'), '{"hosted":false}')
  assert.throws(() => hostedServer({ root: mac, hash: hashPassword('a b') }), /Mac only/)
  const s = hostedServer({ root, hash: hashPassword('maple river') }); await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok))
  try { const url = `http://127.0.0.1:${(s.address() as any).port}/`; for (const p of ['', 'data/site.json', 'index.html']) assert.equal((await get(url + p)).status, 401)
    const r = await get(url + 'sign-in', { method: 'POST' }, 'password=maple+river'); assert.match(r.headers['set-cookie']![0], /Secure/) } finally { s.close(); s.closeAllConnections() }
})
