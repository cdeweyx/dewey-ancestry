// Fails if anything about the real family would go in git. Runs before every commit, and with `npm test` before every merge.
//   node tools/site/check-private.mjs            every file git tracks, or is about to
//   node tools/site/check-private.mjs --staged   only what's staged
//   node tools/site/check-private.mjs --text f   one more file, like a PR description
// With the data folder on this Mac it looks for the real names, photos and pages. Without it, it still
// refuses every picture, database and family file that isn't one of ours.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { artHash, inArt, readArt } from '../../demo/artwork.mjs'
import { DATA, REPO } from './data-folder.mjs'
import { fingerprint, traces } from './verify.mjs'

const OURS = new Set(['app/public/icon.svg', 'app/public/favicon.ico', 'app/public/fonts/hanken.woff2', 'app/public/fonts/goudy.woff2', 'samples/pictures/walter.svg', 'samples/pictures/page.svg', 'samples/ready/bench.svg', 'samples/ready/directory.svg', 'samples/ready/harbour.svg', 'samples/ready/ship-list.svg', 'samples/ready/street.svg', 'tools/site/icon.icns'])
const TEXT = /\.(m?[jt]sx?|jsonc?|html|css|md|txt|py|sh|yml|yaml|toml|svg|plist|csv|webmanifest)$|^(\.gitignore|\.gitkeep|LICENSE|README)$/i
const BINARY_OK = /\.(woff2|icns)$/
// Names of historic public people, such as mapmakers, are fine.
// The one file allowed a picture inside it: the name on its cloth, by its exact contents. The picture is the green weave, made by cloth.mjs from our own drawing.
// One byte different and it's refused like any other. Every other rule still reads it.
const CLOTH = ['app/src/art/the-deweys-case.svg', '555acaecbd291dc1650f0596160c9609c091d6b66df766b8db4bae091fdcbec0']

export function selectedFiles(root, staged) {
  const args = staged ? ['diff', '--cached', '--name-only', '--diff-filter=ACMRT', '-z'] : ['ls-files', '-co', '--exclude-standard', '-z']
  return execFileSync('git', args, { cwd: root, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean)
}

/** In a hook the index is authoritative, including the mode and the blob it points to.
 * On disk, reject links before reading anything in the artwork folder. */
export function fileReader(root, staged) {
  const git = (...args) => execFileSync('git', args, { cwd: root, maxBuffer: 1e8 })
  return f => {
    if (!inArt(f)) {
      if (staged) return git('show', `:${f}`)
      const at = path.resolve(root, f)
      return existsSync(at) ? readFileSync(at) : null
    }
    if (!staged) return readArt(root, f)
    if (!artHash(f)) return null
    const entry = git('ls-files', '--stage', '-z', '--', f).toString()
    const match = /^100644 ([a-f0-9]+) 0\t([^\0]+)\0$/.exec(entry)
    return match?.[2] === f ? git('cat-file', 'blob', match[1]) : null
  }
}

export function checkFiles(files, { names = new Map(), hashes = new Map(), read }) {
  const wrong = []
  for (const f of files) {
    const body = read(f)
    if (body === null) {
      if (inArt(f)) wrong.push(`${f}: missing or unapproved demo artwork`)
      continue
    }
    const base = path.basename(f)
    const hash = createHash('sha256').update(body).digest('hex')
    if (inArt(f)) {
      if (artHash(f) !== hash) wrong.push(`${f}: not the reviewed demo artwork`)
    } else if (/\.(ged|rmtree|rmgc|ftm|sqlite|db|zip|gz|tif|tiff|heic|mov|mp4|webm|jpe?g|png|webp|gif|avif|pdf|bin)$/i.test(base) && !OURS.has(f)) wrong.push(`${f}: pictures, recordings and databases stay out of git`)
    else if (!TEXT.test(base) && !OURS.has(f) && !BINARY_OK.test(base)) wrong.push(`${f}: a kind of file this check can't read`)
    if (hashes.has(hash)) wrong.push(`${f}: the same file is in the family's data folder`)
    if (!TEXT.test(base)) continue
    const text = body.toString('utf8')
    if (/"private"\s*:\s*true/.test(text) && /"people"\s*:/.test(text)) wrong.push(`${f}: this is a real family file`)
    if (/"people"\s*:\s*\[/.test(text) && f.endsWith('.json') && !/"madeUp"\s*:\s*true/.test(text)) wrong.push(`${f}: a family file has to say it's made up`)
    if (/data:image\/(jpe?g|png|webp);base64,[A-Za-z0-9+/]{2000}/.test(text) && !(f === CLOTH[0] && hash === CLOTH[1])) wrong.push(`${f}: has a picture packed inside it`)
    // Only the id is printed, so the check never puts a name in a log.
    for (const id of traces(`${f.replace(/[-_/.]/g, ' ')} . ${text}`, names)) wrong.push(`${f}: has the name of somebody in the real family (${id})`)
  }
  return wrong
}

/** Real names to look for, minus any that the made-up family happens to share. */
export function realNames(dataFolder, sample) {
  const file = path.join(dataFolder, 'family/family.json')
  const names = new Map()
  if (!existsSync(file)) return names
  const fam = JSON.parse(readFileSync(file, 'utf8'))
  for (const p of [...fam.people, ...(fam.relatives ?? [])]) for (const n of [p.name?.full, p.name?.short, p.own_name?.full]) if (n && p.name.known !== false && n.trim().includes(' ')) names.set(fingerprint(n), p.id)
  for (const p of [...sample.people, ...(sample.relatives ?? [])]) for (const n of [p.name?.full, p.name?.short]) if (n) names.delete(fingerprint(n))
  return names
}

function realHashes(dataFolder) {
  const out = new Map()
  const walk = (d) => { for (const n of readdirSync(d)) { const f = path.join(d, n), s = statSync(f); if (s.isDirectory()) walk(f); else if (s.size < 30e6) out.set(createHash('sha256').update(readFileSync(f)).digest('hex'), n) } }
  for (const d of ['family/photos', 'family/pages', 'finds/ready', 'evidence/page', 'evidence/marks']) { const at = path.join(dataFolder, d); if (existsSync(at)) walk(at) }
  return out
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const staged = process.argv.includes('--staged')
  const files = selectedFiles(REPO, staged)
  const sample = JSON.parse(readFileSync(path.join(REPO, 'samples/family.json'), 'utf8'))
  const names = realNames(DATA, sample)
  const i = process.argv.indexOf('--text')
  const extra = i > 0 ? process.argv[i + 1] : null
  const read = fileReader(REPO, staged)
  // The owner's own name is on the repo and its commits already. Everybody else in the family counts.
  const wrong = checkFiles(extra ? [...files, extra] : files, { names, hashes: realHashes(DATA), read }).filter((w) => !w.endsWith('(you)'))
  if (wrong.length) { console.error(`Something about the real family is about to go in git:\n- ${wrong.join('\n- ')}`); process.exit(1) }
  console.log(`Nothing about the real family in ${files.length} files${names.size ? ` (${names.size} real names checked)` : ' (no data folder here, so only the kinds of files were checked)'}`)
}
