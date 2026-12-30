// Fails if anything about the real family would go in git. Runs before every commit, and with `npm test` before every merge.
//   node tools/site/check-private.mjs            every file git tracks, or is about to
//   node tools/site/check-private.mjs --staged   only what's staged
//   node tools/site/check-private.mjs --text f   one more file, like a PR description
// With the data folder on this Mac it looks for the real names, photos and pages. Without it, it still
// refuses every picture, database and family file that isn't one of ours.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, existsSync, lstatSync, openSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { DATA, REPO } from './data-folder.mjs'
import { fingerprint, traces } from './verify.mjs'

const OURS = new Set(['app/public/icon.svg', 'app/public/favicon.ico', 'app/public/fonts/hanken.woff2', 'app/public/fonts/goudy.woff2', 'samples/pictures/walter.svg', 'samples/pictures/page.svg', 'samples/ready/bench.svg', 'samples/ready/directory.svg', 'samples/ready/harbour.svg', 'samples/ready/ship-list.svg', 'samples/ready/street.svg', 'tools/site/icon.icns'])
const TEXT = /\.(m?[jt]sx?|jsonc?|html|css|md|txt|py|sh|yml|yaml|toml|svg|plist|csv|webmanifest)$|^(\.gitignore|\.gitkeep|LICENSE|README)$/i
const BINARY_OK = /\.(woff2|icns)$/
// Names of historic public people, such as mapmakers, are fine.
// The one file allowed a picture inside it: the name on its cloth, by its exact contents. The picture is the green weave, made by cloth.mjs from our own drawing.
// One byte different and it's refused like any other. Every other rule still reads it.
const CLOTH = ['app/src/art/the-deweys-case.svg', '555acaecbd291dc1650f0596160c9609c091d6b66df766b8db4bae091fdcbec0']

// Reviewed fan illustrations. A different name or a single changed byte needs a fresh review.
const DEMO_ART = new Map([
  ['demo/art/face-arryn.webp', 'ba1a37b268f6b59656eec08cdfac062a75ca52dd6cb5f94becd77abdcc1a1aae'],
  ['demo/art/face-arya.webp', 'a07aea02781f6135b62577e0926ea94ba0d5ef617e44833669cb724cef4b1b81'],
  ['demo/art/face-benjen.webp', 'd75475366630d4d19b60d328c7d421419ac4ecacf10a68ecb1d8b2e413b1400b'],
  ['demo/art/face-bran.webp', 'e29e8d84bef4bd6cae6674a75be9135fa17230ebc4afbdd543194517b918d959'],
  ['demo/art/face-brandon.webp', 'c93e90eca87e0383bcaa6bbe4f18fa48c9b6ce8aebacb8513713bdd083f13d25'],
  ['demo/art/face-brynden.webp', 'f736b60769e2a9fda94425ca2a953309c08cd5b2badee8c8ca6d053c7d5994df'],
  ['demo/art/face-catelyn.webp', '33c3df76647c6eee7352a9435e8d9c18d0668a1dd2e1c9e29780eaa9f3ffe6c2'],
  ['demo/art/face-edmure.webp', '5fb4fff17508398baa3b5d6733cd46e38322cfe61d90da58e8c07908e084adb4'],
  ['demo/art/face-hoster.webp', '69f6eb2621e0e4a87a03ab5c292ba95abd3a5d05907ae1c7dd6d37f9ec697265'],
  ['demo/art/face-jon.webp', 'f593071e5311683409dc9049185f48cf1d65dd050f18f2c735ce3a2e0d8b6da8'],
  ['demo/art/face-lyanna.webp', '37243e76430f75a0b0e4b9180b316c3c4c4f43acc29e0b873e1606c879f99218'],
  ['demo/art/face-lysa.webp', 'd4d8135f2742dcd6f81d00622449bb891f4057f5779224b8068f1cf63e60fa5d'],
  ['demo/art/face-ned.webp', 'e2288bdaa6b52ecbeb919f05f90b1bcb23fb7ba1767037b33795460efec6312a'],
  ['demo/art/face-rhaegar.webp', '2e12124edb18f75ad2ee11f9faf4014e4815ec09f4b7f8c9136f5be54b2ed1f9'],
  ['demo/art/face-rickard.webp', 'cc0535bdf9a24c75ed02a7ccb73fa568055d3a53fdfa5a8bbe1de3a187095da4'],
  ['demo/art/face-rickon.webp', '1683499f2a11c97f7e1c06d949a63e572fe421ec6623e80292cc8de40410d27f'],
  ['demo/art/face-robb.webp', '0a38e5a3dbdd78a14cf79074bc7f78b54b811a669a6466b3dd9a0a4362390c10'],
  ['demo/art/face-robin.webp', 'dec26197991a12f0cf0bc89e395844e753e2e44e48549631162f450957722ce0'],
  ['demo/art/face-sansa.webp', 'f3a9205b898701acf03b3817d70eb65370406617394b49d1f8abfba63a5ff075'],
  ['demo/art/face-talisa.webp', '8cb4a699fa47d4f2e8d0ee06b4b8ea14449109142c1e677ef827c2aa5786773c'],
  ['demo/art/parents.webp', '952fd2675896e254f5fec6a5ce6f892916d68eb3deacf1f061ee0a6b729e9bdc'],
  ['demo/art/riverrun.webp', '2786f54b3d1b7d2c76cfcc27fb7f1c59dc44793a88ea9ebafbf709facd586737'],
  ['demo/art/sampler.webp', '0736630ee3583d663715743e06ee30e86e8d0c9f48f8cf2fd1d37040f79369d6'],
  ['demo/art/sansa.webp', '0afc653908edc0bf1fe14a19ae6663672735b847cf070425dbf79765d8e1c7e2'],
  ['demo/art/seal.webp', 'f05154daeb007220834a30bbb7cb5aa6e3c63e5b80a688ef3d32b2e344a75ba5'],
  ['demo/art/siblings.webp', '30ca25e422cea53840f661496c1dc97721ec2e67be6e398eea05aafa1142f20d'],
  ['demo/art/winterfell.webp', '069da2fa7e238098ac2615069fd75656cf1d777a64bef488911d09fdcb2a7ab8'],
])
const inArt = f => f === 'demo/art' || f.startsWith('demo/art/')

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
    if (!DEMO_ART.has(f)) return null
    if (staged) {
      const entry = git('ls-files', '--stage', '-z', '--', f).toString()
      const blob = /^100644 ([a-f0-9]+) 0\t/.exec(entry)?.[1]
      return blob ? git('cat-file', 'blob', blob) : null
    }
    const stat = name => lstatSync(path.join(root, name), { throwIfNoEntry: false })
    if (!stat('demo')?.isDirectory() || !stat('demo/art')?.isDirectory() || !stat(f)?.isFile()) return null
    const fd = openSync(path.join(root, f), constants.O_RDONLY | constants.O_NOFOLLOW)
    try { return readFileSync(fd) } finally { closeSync(fd) }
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
      if (DEMO_ART.get(f) !== hash) wrong.push(`${f}: not the reviewed demo artwork`)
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
  const git = (...a) => execFileSync('git', a, { cwd: REPO, maxBuffer: 1e8 }).toString().split('\0').filter(Boolean)
  const staged = process.argv.includes('--staged')
  const files = staged ? git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z') : git('ls-files', '-co', '--exclude-standard', '-z')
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
