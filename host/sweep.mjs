// Asks for every file in a built site twice: signed out it must refuse, signed in it must arrive whole.
//   node sweep.mjs <built site> <address> <password file>      add --signed-out for the first half alone
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
const [, , SITE, BASE, FILE] = process.argv, only = process.argv.includes('--signed-out')
const files = readdirSync(SITE, { recursive: true }).filter((f) => statSync(path.join(SITE, f)).isFile())
const r = await fetch(BASE + '/sign-in', { method: 'POST', redirect: 'manual', body: new URLSearchParams({ password: readFileSync(FILE, 'utf8').trim() }) })
if (r.status !== 303) { console.log('Couldn’t sign in', r.status); process.exit(1) }
const Cookie = r.headers.getSetCookie()[0].split(';')[0]
let leaked = 0, broken = 0, at = 0, slowest = 0; const kinds = {}
const one = async (f) => {
  const url = BASE + '/' + f.split(path.sep).map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1')
  const out = await fetch(url, { redirect: 'manual' }), page = Buffer.from(await out.arrayBuffer())
  // The front page alone answers 200 signed out, so chat apps can draw its picture. It has to be the password page, kept by nobody, and never the site's own page.
  const door = url === BASE + '/' && out.status === 200 && page.includes('action="/sign-in"') && !page.equals(readFileSync(path.join(SITE, f))) && /no-store/.test(out.headers.get('cache-control'))
  if (out.status !== 401 && !door) { leaked++; console.log('NOT REFUSED', out.status, f) }
  if (only) return
  const t = performance.now(), inn = await fetch(url, { redirect: 'manual', headers: { Cookie } }), got = Buffer.from(await inn.arrayBuffer())
  slowest = Math.max(slowest, performance.now() - t)
  if (inn.status !== 200 || !got.equals(readFileSync(path.join(SITE, f))) || !/^private/.test(inn.headers.get('cache-control'))) { broken++; console.log('BROKEN', inn.status, f) }
  kinds[path.extname(f) || f] ??= inn.headers.get('content-type')
}
await Promise.all(Array.from({ length: 12 }, async () => { while (at < files.length) await one(files[at++]) }))
console.log(`${files.length} files: ${leaked} not refused signed out, ${broken} broken signed in${only ? ' (not asked)' : ''}. Slowest ${Math.round(slowest)} ms.`); console.log(kinds)
process.exit(leaked || broken ? 1 : 0)
