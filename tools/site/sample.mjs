// Only these reviewed fixtures and static files may accompany the app. Review changes
// individually before changing sample.json. Never refresh the list during a build.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { devNull } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'

const repo = path.resolve(import.meta.dirname, '../..')
const title = 'The Merrows'
const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const check = (ok) => { if (!ok) throw new Error('Unexpected sample content') }
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')

// Never descend through a link, even a link to a file with the right contents.
function walk(root, dir, visit, allowed) {
  const here = path.join(root, dir)
  check(lstatSync(here).isDirectory())
  for (const entry of readdirSync(here, { withFileTypes: true })) {
    const name = path.posix.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (allowed) check(allowed.some((file) => file.startsWith(name + '/')))
      walk(root, name, visit, allowed)
    } else {
      check(entry.isFile())
      visit(name)
    }
  }
}

export function review(root, stage) {
  const manifest = path.join(repo, 'tools/site/sample.json')
  check(lstatSync(manifest).isFile())
  const inventory = read(manifest)
  const files = Object.keys(inventory), missing = new Set(files)
  check(lstatSync(path.join(root, 'app')).isDirectory())
  check(lstatSync(path.join(root, 'app/index.html')).isFile())
  walk(root, 'app/src', () => {})
  for (const dir of ['samples', 'app/public']) walk(root, dir, (name) => {
    check(missing.delete(name))
    const bytes = readFileSync(path.join(root, name))
    check(hash(bytes) === inventory[name])
    // The packer (including its executable film fixture) uses this verified copy.
    if (!stage) return
    const dest = path.join(stage, name)
    mkdirSync(path.dirname(dest), { recursive: true })
    writeFileSync(dest, bytes, { flag: 'wx' })
  }, files)
  check(!missing.size)
  for (const name of ['family', 'finds', 'steps', 'chapters/the-bet', 'views/timeline/moments']) {
    const doc = read(path.join(stage ?? root, 'samples', name + '.json'))
    check(doc.madeUp === true && !('private' in doc))
  }
  return inventory
}

async function compile(stage, inventory) {
  const { build } = await import('vite')
  const { configFor } = await import('../../vite.config.ts')
  const config = configFor(readFileSync(path.join(stage, 'app/public/notices.txt'), 'utf8'))
  const dist = path.join(stage, 'dist')
  await build({
    configFile: false, envDir: false, mode: 'sample', logLevel: 'silent',
    root: path.join(repo, 'app'), base: config.base,
    publicDir: path.join(stage, 'app/public'),
    build: { ...config.build, outDir: dist },
    plugins: [{
      name: 'sample-page',
      transformIndexHtml: {
        order: 'pre',
        handler: (html) => html.replace(/<title>.*?<\/title>/, '<title>' + title + '</title>')
          .replace(/<link rel="apple-touch-icon"[^>]*>/, ''),
      },
    }],
  })
  walk(dist, '', (name) => {
    if (name === 'index.html' || /^assets\/[\w.-]+\.(js|css)$/.test(name)) return
    check(hash(readFileSync(path.join(dist, name))) === inventory['app/public/' + name])
  })
  return dist
}

async function make(stage, dist, name, pack) {
  const { readChapters } = await import('./chapters.mjs')
  const { readCredits } = await import('./credits.mjs')
  const dir = path.join(stage, 'samples'), at = (file) => path.join(dir, file)
  const film = name === 'sample-film' ? (await import(pathToFileURL(at('film.mjs')))).default : null
  const out = path.join(stage, name)
  await pack({
    family: read(at('family.json')), finds: read(at('finds.json')), title,
    story: read(at('steps.json')), looks: read(at('steps-looks.json')), film, filmDir: at('film'),
    chapters: readChapters(at('chapters')), credits: readCredits(at('credits.md')),
    dirs: { photos: at('pictures'), finds: dir }, parts: { views: at('views') }, dist, out,
  })
  verifySample(out, dist)
}

export function verifySample(out, dist) {
  const files = new Set()
  walk(out, '', (name) => files.add(name))
  const bytes = (name) => {
    check(files.has(name))
    return readFileSync(path.join(out, name))
  }
  const site = JSON.parse(bytes('data/site.json'))
  const expected = new Set(['data/site.json'])
  walk(dist, '', (name) => {
    expected.add(name)
    if (name !== 'index.html') check(bytes(name).equals(readFileSync(path.join(dist, name))))
  })
  for (const [id, names] of Object.entries({ places: ['atlas', 'words'], timeline: ['moments'], summary: ['story'] })) {
    const base = site.views[id]
    check(new RegExp('^parts/view_' + id + '-[a-f0-9]{10}/$').test(base))
    for (const file of names) expected.add(base + file + '.json')
  }
  const firstPath = /href="(data\/first-[a-f0-9]{10}\.json)"[^>]* data-family/.exec(bytes('index.html').toString())?.[1]
  const first = JSON.parse(bytes(firstPath))
  for (const [kind, file] of [['first', firstPath], ['rest', first.rest]]) {
    check(file === 'data/' + kind + '-' + hash(bytes(file)).slice(0, 10) + '.json')
    expected.add(file)
  }
  for (const doc of [site, first]) {
    check(doc.madeUp === true && doc.hosted === false && doc.title === title && !('private' in doc))
    check(!doc.parts.flight && !doc.parts.landing && !Object.keys(doc.landings).length && !Object.keys(doc.records).length)
  }
  for (const name of files) {
    if (name.endsWith('.gz')) {
      // Match the complete stream, including any trailing bytes or extra members.
      check(bytes(name).equals(gzipSync(bytes(name.slice(0, -3)), { level: 9 })))
      continue
    }
    check(expected.delete(name) || /^(?:img|parts\/view_timeline-[a-f0-9]{10}\/cuts)\/[a-f0-9]{16}-\d+\.webp$/.test(name))
    if (/\.(html|js|css|json|svg|txt)$/.test(name)) {
      const body = bytes(name)
      check(!/\/Users\/|file:\/\/|\.nosync\/|DEWEY_DATA|DEWEY_FLIGHT|apple-touch-icon|The Deweys|"private"\s*:\s*true/i.test(body.toString()))
      if (body.length >= 1400 && !name.endsWith('.txt')) check(files.has(name + '.gz'))
    }
  }
  check(!expected.size)
}

export async function runSample(args, pack) {
  const build = path.join(repo, 'build')
  let stage, phase = 'inputs'
  const outputs = ['sample', 'sample-film']
  const clear = () => {
    for (const name of outputs) for (const suffix of ['', '.old', '.next']) rmSync(path.join(build, name + suffix), { recursive: true, force: true })
  }
  try {
    // Neither the protected data defaults nor a developer's Vite environment are sample inputs.
    for (const key of Object.keys(process.env)) if (/^(DEWEY_|VITE_|VIEWS$)/.test(key)) delete process.env[key]
    process.env.DEWEY_DATA = devNull
    if (args.length === 1 && args[0] === '--test') {
      review(repo)
      phase = 'tests'
      execFileSync(process.execPath, ['--test', 'tests/*.test.ts'], { cwd: repo, stdio: 'inherit' })
      return
    }
    if (!lstatSync(build, { throwIfNoEntry: false })) mkdirSync(build)
    check(lstatSync(build).isDirectory())
    if (args.length === 1 && args[0] === '--sample') outputs.pop()
    if (args.length === 2 && args[0] === '--sample' && args[1] === '--film') outputs.shift()
    const linked = outputs.some((name) => lstatSync(path.join(build, name), { throwIfNoEntry: false })?.isSymbolicLink())
    clear()
    check(!linked)
    check(!args.length || outputs.length === 1)
    stage = mkdtempSync(path.join(build, '.sample-'))
    const inventory = review(repo, stage)
    process.env.NODE_ENV = 'production'
    phase = 'type checking'
    execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { cwd: repo, stdio: 'pipe' })
    phase = 'compilation'
    const dist = await compile(stage, inventory)
    phase = 'packing'
    // The legacy CLI passes its packer directly. Importing the pending entry module would deadlock.
    pack ??= (await import('./pack.mjs')).pack
    for (const name of outputs) await make(stage, dist, name, pack)
    for (const name of outputs) renameSync(path.join(stage, name), path.join(build, name))
    console.log('Built ' + outputs.join(' and '))
  } catch {
    if (stage) clear()
    console.error('Sample check failed at ' + phase + '.')
    process.exitCode = 1
  } finally {
    if (stage) rmSync(stage, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await runSample(process.argv.slice(2))
