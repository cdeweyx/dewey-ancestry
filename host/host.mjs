// Everything the hosted site needs, from this Mac. Secrets live in ~/.config/dewey-ancestry, never in a repo.
// Run these from the repo's host folder.
//   node host.mjs release <built site>   put a build up          node host.mjs off    take the site offline
//   node host.mjs back                   go back one version     node host.mjs on     bring it back
//   node host.mjs password               read ~/.config/dewey-ancestry/site-password; the next release uses it
//   node host.mjs status                 what's live
import { spawnSync } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

const HERE = import.meta.dirname, HOME = path.join(homedir(), '.config/dewey-ancestry')
const at = (n) => path.join(HOME, n)
const WRANGLER = process.env.WRANGLER ?? path.join(HERE, '../node_modules/wrangler/bin/wrangler.js')
const [, , command, ...rest] = process.argv
const fail = (m) => { console.error(m); process.exit(1) }
const save = (n, v) => { mkdirSync(HOME, { recursive: true, mode: 0o700 }); writeFileSync(at(n), v, { mode: 0o600 }); chmodSync(at(n), 0o600) }
const json = (n) => (existsSync(at(n)) ? JSON.parse(readFileSync(at(n), 'utf8')) : {})

function wrangler(args, { quiet = false } = {}) {
  const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }
  if (existsSync(at('deploy-key'))) Object.assign(env, { CLOUDFLARE_API_TOKEN: readFileSync(at('deploy-key'), 'utf8').trim(), CLOUDFLARE_ACCOUNT_ID: readFileSync(at('account'), 'utf8').trim() })
  const r = spawnSync(process.execPath, [WRANGLER, ...args], { cwd: HERE, env, encoding: 'utf8', stdio: ['ignore', quiet ? 'pipe' : 'inherit', 'inherit'], maxBuffer: 1 << 28 })
  if (r.status !== 0) fail(`Cloudflare's tool stopped (${args[0]} ${args[1] ?? ''}). Nothing after that step ran.`)
  return r.stdout
}

const CLOSED = 'closed'
/** Every version that has been live, newest first, each once. */
function history() {
  const versions = new Map(JSON.parse(wrangler(['versions', 'list', '--json'], { quiet: true })).map((v) => [v.id, v]))
  const seen = new Set(), out = []
  for (const d of JSON.parse(wrangler(['deployments', 'list', '--json'], { quiet: true })).sort((a, b) => b.created_on.localeCompare(a.created_on))) {
    const id = d.versions[0].version_id
    if (seen.has(id)) continue
    seen.add(id)
    const v = versions.get(id)
    out.push({ id, live: out.length === 0, made: v?.metadata?.created_on ?? '', closed: v?.annotations?.['workers/message'] === CLOSED })
  }
  return out
}
function go(v) {
  // A version keeps the password it was made with, so an old one could bring an old password back.
  const since = json('about.json').passwordSince
  if (!v) fail('There’s no earlier version to go to.')
  if (since && v.made < since) fail('That version is from before the password changed, so it would bring the old password back. Release again instead.')
  wrangler(['versions', 'deploy', `${v.id}@100%`, '--yes'])
}

if (command === 'password') {
  // Cloudflare gets a fingerprint of the password, mixed with a long random secret, and never the password.
  const typed = readFileSync(rest[0] ?? at('site-password'), 'utf8').trim()
  if (typed.length < 8) fail('That’s too short.')
  const PASSWORD_KEY = randomBytes(32).toString('hex'), COOKIE_KEY = json('secrets.json').COOKIE_KEY ?? randomBytes(32).toString('hex')
  const tidy = typed.toLowerCase().replace(/[\s-]+/g, ' ')
  save('secrets.json', JSON.stringify({ PASSWORD_KEY, COOKIE_KEY, PASSWORD_PRINT: createHmac('sha256', PASSWORD_KEY).update(`password:${tidy}`).digest('hex') }))
  save('about.json', JSON.stringify({ passwordSince: new Date().toISOString() }))
  console.log('Saved. It takes effect with the next release, and everyone signs in again.')
} else if (command === 'release') {
  const site = rest[0] && path.resolve(rest[0])
  if (!site || !existsSync(path.join(site, 'index.html'))) fail('Name the folder with the built site.')
  if (site !== path.join(HERE, 'empty') && JSON.parse(readFileSync(path.join(site, 'data/site.json'), 'utf8')).hosted !== true) fail('This build is for the Mac only. Make one for hosting.')
  if (!existsSync(at('secrets.json'))) fail('Set a password first.')
  // Whatever else was checked or skipped, a door with a plain stand-in for its page, picture or icon never goes online.
  const plain = await (await import('./check-open.mjs')).real(process.env.DATA ?? path.join(homedir(), 'Documents/development/projects.nosync/dewey-ancestry-data'), true)
  if (plain.length) fail(`${plain.join('\n')}\nNothing went up. Run before-upload.sh first.`)
  wrangler(['deploy', '--assets', site, '--secrets-file', at('secrets.json'), '--message', 'release', ...rest.slice(1)])
} else if (command === 'off') {
  wrangler(['deploy', '--config', 'wrangler.closed.jsonc', '--message', CLOSED])
} else if (command === 'on') {
  const all = history()
  if (!all[0]?.closed) fail('The site is already on.')
  go(all.find((v) => !v.closed))
} else if (command === 'back') {
  const open = history().filter((v) => !v.closed), live = open.find((v) => v.live)
  go(live ? open.filter((v) => v.made < live.made).sort((a, b) => b.made.localeCompare(a.made))[0] : open[1])
} else if (command === 'status') {
  for (const v of history().slice(0, 6)) console.log(v.live ? 'live   ' : '       ', v.made, v.id, v.closed ? '(offline page)' : '')
} else fail('Use: release <built site> | off | on | back | password | status')
