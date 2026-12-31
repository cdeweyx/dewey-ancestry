// Shared by the repository check and the standalone builder. No site or data-folder imports.
import { createHash } from 'node:crypto'
import { closeSync, constants, lstatSync, openSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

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
  ['demo/art/tree.svg', 'af7b4c9e72e654161b10e4b33cf9c1cf59e27126fb83d9877115d4360de64c45'],
  ['demo/art/winterfell.webp', '069da2fa7e238098ac2615069fd75656cf1d777a64bef488911d09fdcb2a7ab8'],
])
export const inArt = f => f === 'demo/art' || f.startsWith('demo/art/')

export const artHash = file => DEMO_ART.get(file)

function directory(root) {
  return ['demo', 'demo/art'].every(name => lstatSync(path.join(root, name), { throwIfNoEntry: false })?.isDirectory())
}

export function readArt(root, file) {
  if (!DEMO_ART.has(file) || !directory(root)) return null
  const at = path.join(root, file)
  if (!lstatSync(at, { throwIfNoEntry: false })?.isFile()) return null
  const fd = openSync(at, constants.O_RDONLY | constants.O_NOFOLLOW)
  try { return readFileSync(fd) } finally { closeSync(fd) }
}

// Hand the builder the checked bytes themselves. Never let it reopen a source by name.
export function reviewedArt(root) {
  const invalid = () => { throw Error('Expected the complete reviewed demo artwork') }
  if (!directory(root)) invalid()
  const files = readdirSync(path.join(root, 'demo/art'))
  if (files.length !== DEMO_ART.size || files.some(name => !DEMO_ART.has('demo/art/' + name))) invalid()
  const snapshot = new Map()
  for (const [file, hash] of DEMO_ART) {
    const bytes = readArt(root, file)
    if (!bytes || createHash('sha256').update(bytes).digest('hex') !== hash) invalid()
    snapshot.set(file, bytes)
  }
  return snapshot
}
