// Tries the door the way a stranger, a family member and a guesser would. Never prints the password or a cookie.
//   node test.mjs http://localhost:8799 <password file>      add --guess to run the many-wrong-tries part
import { readFileSync } from 'node:fs'
import { WANT, wrongWith } from './check-open.mjs'
const [, , BASE, FILE] = process.argv, local = BASE.includes('localhost'), guess = process.argv.includes('--guess')
const right = readFileSync(FILE, 'utf8').trim()
let bad = 0
const ok = (name, pass, saw = '') => { if (!pass) bad++; console.log(pass ? 'pass' : 'FAIL', name, saw) }
const get = (p, h = {}, o = {}) => fetch(BASE + p, { redirect: 'manual', headers: h, ...o })
const from = (ip) => (local ? { 'CF-Connecting-IP': ip } : {})
const signIn = (password, h = {}) => get('/sign-in', { 'Content-Type': 'application/x-www-form-urlencoded', ...h }, { method: 'POST', body: new URLSearchParams({ password }) })
const jar = (r) => r.headers.getSetCookie().map((c) => c.split(';')[0])

const FILES = ['/index.html', '/data/family.json', '/data/site.json', '/img/0123456789abcdef-test.webp', '/parts/flight-0123456789/map.bin', '/assets/index.js', '/favicon.ico', '/robots.txt', '/sitemap.xml', '/data/../data/family.json', '/data/%66amily.json', '//data/family.json', '/data/family.json?x=1', '/sign-in/../data/family.json', '/family/family.json', '/.git/config', '/cdn-cgi/../data/family.json', '/data/', '/img/', '/parts/', '/data/site.json.map', '/site.json', '/finds/finds.json', '/finds/ready/', '/parts/records/index.json', '/parts/records/1.jpg', '/parts/flight/flight.js', '/parts/landing/index.js', '/photos/', '/fonts/hanken.woff2', '/icon.svg', '/.env', '/wrangler.jsonc', '/src/worker.js', '/backup.zip', '/design.html', '/projects/dewey-ancestry', '/api/phone', '/visit', '/INDEX.HTML', '/index', '/%2e%2e/data/site.json', '/data%2fsite.json', '/sign-in']
for (const p of FILES) for (const accept of ['*/*', 'text/html']) {
  const r = await get(p, { Accept: accept }), t = await r.text()
  const cdn = [400, 404].includes(r.status) && r.headers.get('server') === 'cloudflare' && p.includes('cdn-cgi')
  if (r.status !== 401 && !cdn || /family data|nothing here/i.test(t)) ok(`signed out ${p} (${accept})`, false, r.status)
}
ok(`signed out: ${FILES.length} addresses refuse, asked two ways`, !bad)
for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH']) { const r = await get('/data/family.json', {}, { method: m }); if (r.status !== 401) ok(`signed out ${m}`, false, r.status) }
// Near misses of the open files, and everything beside them, with each way of asking.
const NEAR = Object.keys(WANT).flatMap((n) => { const [a, b] = [n.slice(0, n.lastIndexOf('.')), n.slice(n.lastIndexOf('.') + 1)]; return [`/${n}/`, `/${n}?x=1`, `/${n}?`, `/${n}%20`, `/${n}%00`, `/${n}.`, `/${n}.gz`, `/${n}.map`, `/${n};x`, `/${n}/data/site.json`, `/${n}/..%2fdata/site.json`, `/${n}%2f..%2fdata%2fsite.json`, `//${n}`, `/open/${n}`, `/src/open/${n}`, `/img/${n}`, `/data/${n}`, `/./x/${n}`, `/${n.toUpperCase()}`, `/${n[0].toUpperCase()}${n.slice(1)}`, `/%${n.charCodeAt(0).toString(16)}${n.slice(1)}`, `/${a}`, `/${a}.webp`, `/${a}.${b === 'jpg' ? 'jpeg' : 'jpg'}`, `/${a}-1.${b}`, `/${a}2.${b}`, `/ ${n}`.replace(' ', '%20'), `/${n}x`] }).concat('/share', '/share.png', '/icon.png', '/favicon.png', '/favicon.ico', '/apple-touch-icon-precomposed.png', '/open', '/open/', '/src/open/', '/public/', '/manifest.webmanifest', '/index.html?share.jpg', '/data/site.json?share.jpg', '/data/site.json#/share.jpg', '/share.jpg/../data/site.json', '/apple-touch-icon.png/../img/')
let near = 0; for (const p of NEAR) if (!(p.endsWith('?'))) for (const accept of ['*/*', 'text/html', 'image/*']) for (const method of ['GET', 'HEAD']) { const r = await get(p, { Accept: accept }, { method }), t = await r.text(); near++; const theirs = !local && r.status === 400 && p.endsWith('%00') && (method === 'HEAD' || (t.length < 500 && /<center>cloudflare<\/center>/.test(t))) // Cloudflare turns this one away before the door sees it, with a short page of its own
  if ((r.status !== 401 && !theirs) || /family data|nothing here/i.test(t)) ok(`near miss ${method} ${p} (${accept})`, false, r.status) }
ok(`${NEAR.length} near misses of the open names refuse (${near} asks)`, !bad)
for (const n of Object.keys(WANT)) {
  const r = await get(`/${n}`), b = Buffer.from(await r.arrayBuffer()), h = await get(`/${n}`, {}, { method: 'HEAD' }), wrong = wrongWith(n, b)
  ok(`${n} opens without the password, as a picture and nothing else`, r.status === 200 && h.status === 200 && !wrong.length && /^image\/(jpeg|png)$/.test(r.headers.get('content-type')) && !r.headers.getSetCookie().length, wrong.join(', '))
  for (const m of ['POST', 'PUT', 'DELETE', 'OPTIONS']) if ((await get(`/${n}`, {}, { method: m })).status !== 401) ok(`${m} /${n} refused`, false)
}
const front = await get('/'), html = await front.text()
for (const ua of ['facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)', 'WhatsApp/2.26.20.72 I', 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0']) { const r = await get('/', { 'User-Agent': ua, Range: 'bytes=0-524288' }); if (r.status !== 200 || (await r.text()) !== html) ok(`the same page for ${ua.slice(0, 24)}`, false, r.status) }
{ const tag = (k) => new RegExp(`<meta (?:property|name)="${k}" content="([^"]*)">`).exec(html)?.[1], head = html.slice(0, html.indexOf('<style>'))
  ok('the sharing tags are there, near the top', tag('og:title') === 'The Deweys' && tag('og:image') === 'https://ancestry.conordewey.com/share.jpg' && tag('og:image:width') === '1200' && tag('og:image:height') === '630' && !!tag('og:image:alt') && tag('twitter:card') === 'summary_large_image' && head.includes('og:image') && head.length < 6000, head.length)
  ok('the browser bar, the page and what’s behind it are one color', /<meta name="theme-color" content="#e9eef2">/.test(html) && /html ?\{ ?background: ?#e9eef2;/.test(html) && /body ?\{[^}]*background: ?#e9eef2;/.test(html) && !/position: ?(fixed|sticky)/.test(html))
  ok('the page is small enough to send every time', Buffer.byteLength(html) <= 150_000, `${Math.round(Buffer.byteLength(html) / 1000)} KB`)
  ok('and one plain description, with nothing about the family', html.match(/description/gi)?.length === 1 && html.includes('<meta property="og:description" content="A private site. It opens with a password.">')) }
ok('front page is the password page, as a plain 200', front.status === 200 && html.includes('<label for="p">Password</label>'))
ok('it names only the Deweys', !/ancestry|family/i.test(html.replace(/<style>[\s\S]*<\/style>/, '').replaceAll('https://ancestry.conordewey.com/', '')))
ok('search engines told to stay out', /noindex/.test(front.headers.get('x-robots-tag')) && html.includes('name="robots" content="noindex,nofollow'))
ok('nothing kept by shared caches', /^no-store/.test(front.headers.get('cache-control')))

const w = await signIn('not the password', from('10.0.0.1'))
ok('wrong password refused', w.status === 401 && jar(w).length === 0, w.status)
const x = await signIn(right, { 'Sec-Fetch-Site': 'cross-site', ...from('10.0.0.1') })
ok('sign-in sent from another site refused', x.status === 403 && jar(x).length === 0, x.status)
const big = await signIn('x'.repeat(5000), from('10.0.0.1')); ok('huge password refused', big.status === 413, big.status)
const a = await signIn(right, from('10.0.0.1')), A = jar(a)
ok('right password opens', a.status === 303 && A.length === 3, a.status)
ok('cookies are locked down', a.headers.getSetCookie().every((c) => /^__Host-/.test(c) && (/^__Host-here=1;/.test(c) ? /; Secure; SameSite=Lax/ : /; Secure; HttpOnly; SameSite=Lax/).test(c) && /; Path=\/;/.test(c) && !/domain/i.test(c)))
const visit = A[0], device = A[1]
const seen = async (c) => { const r = await get('/', { Cookie: c }); return r.status === 200 && (await r.text()) !== html } // "/" is a 200 for everybody, so being let in has to mean the site itself
const inside = await get('/', { Cookie: A.join('; ') }); ok('signed in, the site answers', inside.status === 200 && await seen(A.join('; ')), inside.status)
ok('signed-in pages stay private', /^private/.test(inside.headers.get('cache-control')))
ok('and no browser keeps the page, so Back after signing out can’t show it', /no-store/.test(inside.headers.get('cache-control')))
{ const h = await (await get('/', { Cookie: visit, Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' })).text(); ok('nothing added to our pages on the way', !/cloudflareinsights|beacon\.min/.test(h + html)) }
{ const h = (r) => r.headers.getSetCookie(), old = h(await get('/', { Cookie: visit })), m = /^__Host-here=1; Path=\/; Max-Age=(\d+); Secure; SameSite=Lax$/.exec(old[0] ?? '')
  ok('a visit from before gets the open cookie, for as long as it has left', old.length === 1 && m && Math.abs(Number(m[1]) - (Number(visit.split('=')[1].split('.')[0]) - Date.now()) / 1000) < 60, old.length)
  ok('and isn’t given it twice', h(await get('/', { Cookie: `${visit}; ${A[2]}` })).length === 0) }
{ const i = await get('/visit', { Cookie: visit }, { method: 'HEAD' }), o = await get('/visit', { Cookie: A[2] }, { method: 'HEAD' }); ok('a tab can ask whether it’s still signed in', i.status === 204 && o.status === 401 && /^no-store/.test(i.headers.get('cache-control')), `${i.status}/${o.status}`) }
const file = await get('/data/site.json', { Cookie: visit }); ok('signed in, a file answers', file.status === 200 && /^private/.test(file.headers.get('cache-control')), file.status)
const tag = file.headers.get('etag')
if (tag) { ok('a kept copy is checked, signed in', (await get('/data/site.json', { Cookie: visit, 'If-None-Match': tag })).status === 304); ok('and refused, signed out', (await get('/data/site.json', { 'If-None-Match': tag })).status === 401) }
ok('signed in, a missing file is a 404', (await get('/nope.json', { Cookie: visit })).status === 404)

const [name, value] = visit.split('='), [ends, sig] = value.split('.')
const flip = (s) => (s[0] === '0' ? '1' : '0') + s.slice(1)
for (const [what, c] of [['with a later end', `${name}=${Number(ends) + 86400000}.${sig}`], ['with an edited signature', `${name}=${ends}.${flip(sig)}`], ['with no signature', `${name}=${ends}.`], ['cut short', visit.slice(0, -1)], ['already over', `${name}=1700000000000.${sig}`], ['made from the device cookie', `${name}=${device.split('=')[1]}`], ['the device cookie alone', device], ['the open one alone', A[2]], ['the open one with a device', `${A[2]}; ${device}`], ['under the old name', `visit=${value}`]])
  ok(`cookie ${what} refused`, (await get('/data/site.json', { Cookie: c })).status === 401 && !(await seen(c)))

const b = await signIn(right, from('10.0.0.2')), B = jar(b)
ok('second device signs in on its own', b.status === 303 && B[1] !== device)
ok('both stay signed in', await seen(visit) && await seen(B[0]))

const o = await get('/sign-out', { Cookie: visit, 'Sec-Fetch-Site': 'same-origin' }), gone = o.headers.getSetCookie()
ok('signing out ends the visit and goes to the password page', o.status === 303 && o.headers.get('location') === '/' && gone.length === 2 && /^__Host-visit=;.*Max-Age=0/.test(gone[0]) && /^__Host-here=;.*Max-Age=0/.test(gone[1]) && /cache/.test(o.headers.get('clear-site-data')))
ok('after it, the page and the family data refuse', (await (await get('/', { Cookie: jar(o).join('; ') })).text()) === html && (await get('/data/site.json', { Cookie: jar(o).join('; ') })).status === 401)
ok('signing out while signed out is harmless', (await get('/sign-out')).status === 303)
ok('another site can’t sign someone out', (await get('/sign-out', { Cookie: visit, 'Sec-Fetch-Site': 'cross-site' })).headers.getSetCookie().length === 0)

if (guess) {
  const many = await Promise.all(Array.from({ length: 40 }, (_, i) => signIn(`guess ${i}`, from('10.0.0.9'))))
  const count = (s) => many.filter((r) => r.status === s).length
  ok('40 wrong at once: 5 checked, 35 blocked', count(401) === 5 && count(429) === 35, `${count(401)}/${count(429)}`)
  const late = await signIn(right, from('10.0.0.9'))
  ok('right password from that address waits', late.status === 429, `Retry-After ${late.headers.get('retry-after')} s`)
  ok('someone already signed in is untouched', await seen(visit))
  ok('a device that signed in before gets in from the blocked address', (await signIn(right, { Cookie: device, ...from('10.0.0.9') })).status === 303)
  if (local) {
    ok('another home gets in', (await signIn(right, from('10.0.0.3'))).status === 303)
    const spread = []; for (let i = 0; i < 60; i++) spread.push((await signIn('guess', from(`10.1.0.${i}`))).status)
    ok('60 addresses, one wrong try each: shared cap stops them', spread.filter((s) => s === 401).length <= 15, `${spread.filter((s) => s === 401).length} checked`)
    const fresh = await signIn(right, from('10.2.0.1')); ok('a brand-new device then waits', fresh.status === 429, `Retry-After ${fresh.headers.get('retry-after')} s`)
    ok('a family device still gets in', (await signIn(right, { Cookie: device, ...from('10.2.0.2') })).status === 303)
    const own = []; for (let i = 0; i < 9; i++) own.push((await signIn('guess', { Cookie: device, ...from('10.2.0.2') })).status)
    ok('a family device can’t guess freely either', own.filter((s) => s === 401).length === 5)
  } else {
    console.log('waiting for the block to end'); await new Promise((r) => setTimeout(r, (Number(late.headers.get('retry-after')) + 2) * 1000))
    ok('after the wait, the right password opens', (await signIn(right)).status === 303)
  }
}
console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0)
