// Build only the illustrated edition. No site packer, environment file, public folder or server.
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { artHash, reviewedArt } from './artwork.mjs'

const root = import.meta.dirname
const scratch = resolve(root, '../.context/tmp')
const destination = resolve(scratch, 'winterfell')
// A failed run must leave no previous or partial edition at the release path.
for (const dir of [resolve(root, '../.context'), scratch]) {
  await mkdir(dir, { recursive: true })
  if (!(await lstat(dir)).isDirectory()) throw Error('Unexpected build directory')
}
await rm(destination, { recursive: true, force: true })
const art = reviewedArt(resolve(root, '..'))
const stage = await mkdtemp(resolve(scratch, 'winterfell-'))
try {
  await bundle(stage)
  await rename(stage, destination)
} finally {
  await rm(stage, { recursive: true, force: true })
}

async function bundle(outDir) {
  const { build } = await import('vite')
  const { look } = await import('../app/src/views/tree/look.ts')
  const prefix = '\0still:'
  const emitted = new Map()
  const icon = art.get('demo/art/tree.svg')
  let iconPath
  const notices = resolve(root, '../app/public/notices.txt')
  const fonts = resolve(root, '../app/public/fonts')
  for (const name of ['../LICENSE', '../app', '../app/public', '../app/public/fonts', '../app/public/fonts/OFL.txt',
    '../app/public/fonts/hanken.woff2', '../app/public/fonts/goudy.woff2', '../app/public/notices.txt']) {
    if ((await lstat(resolve(root, name))).isSymbolicLink()) throw Error('Unexpected static input link')
  }
  const banner = await readFile(notices, 'utf8')
  // In the shared fan, the two fields between the rings and their faces
  // describe the center portrait. Give them neutral names in this bundle.
  const keys = Object.keys(look)
  const center = keys.slice(keys.indexOf('rings') + 1, keys.indexOf('fanFaces'))
  if (center.length !== 2 || center[1] !== center[0] + 'Name') throw Error('Review the fan dimensions before building')
  const fields = new RegExp(`\\b${center[0]}(Name)?\\b`, 'g')

  await build({
    root, configFile: false, envDir: false, publicDir: false, base: './',
    resolve: { alias: { '/fonts': fonts } },
    plugins: [{
      name: 'still-views', enforce: 'pre',
      transformIndexHtml() {
        return [{ tag: 'link', injectTo: 'head', attrs: { rel: 'icon', type: 'image/svg+xml', href: './' + iconPath } }]
      },
      transform(code, id) {
        if (!id.includes('/app/src/views/tree/')) return
        // Still mode in the shared viewer retains a Web Animations fade on resize.
        // Omit that call here as well as turning off transitions in the demo CSS.
        if (id.endsWith('/tree/stage.ts')) code = code.replace(/^.*this\.host\.animate\(.*$/gm, '')
        return code.replace(fields, 'focusRadius$1')
      },
      generateBundle(_, files) {
        // Emit the checked bytes before Vite writes the relative link into the page.
        const iconRef = this.emitFile({ type: 'asset', name: 'tree.svg', source: icon })
        iconPath = this.getFileName(iconRef)
        emitted.set(iconPath, icon)
        const scripts = Object.values(files).filter(file => file.type === 'chunk')
        if (scripts.length !== 1 || scripts[0].code.includes(center[0]) || scripts[0].code.includes('.animate(')) throw Error('Unexpected viewer code in the static edition')
      },
      load(id) {
        if (!id.startsWith(prefix)) return
        const file = id.slice(prefix.length)
        const source = art.get(file)
        if (!source) throw Error('Unreviewed illustration')
        const fileName = 'assets/' + basename(file, '.webp') + '-' + artHash(file).slice(0, 12) + '.webp'
        this.emitFile({ type: 'asset', fileName, source })
        emitted.set(fileName, source)
        return 'export default ' + JSON.stringify('./' + fileName)
      },
      // Use the viewer's switcher without discovering or bundling its live views.
      resolveId(id, importer) {
        if (/\.webp(?:$|[?#])/i.test(id)) {
          const file = 'demo/' + id.slice(2)
          if (importer !== resolve(root, 'assets.ts') || !id.startsWith('./') || !art.has(file)) throw Error('Unexpected illustration import')
          return prefix + file
        }
        if (id === './phone.ts' && importer?.endsWith('/views/tree/index.tsx')) return resolve(root, 'phone.ts')
        if (id === './load.ts' && importer?.endsWith('/views/switcher.tsx')) return resolve(root, 'views.ts')
      },
    }],
    build: {
      outDir, emptyOutDir: true, assetsInlineLimit: 0, target: ['chrome120', 'safari17'], modulePreload: false,
      rolldownOptions: { output: { comments: { legal: true }, banner: `/*!\n${banner}*/` } },
    },
  })
  await mkdir(resolve(outDir, 'fonts'), { recursive: true })
  await copyFile(resolve(fonts, 'OFL.txt'), resolve(outDir, 'fonts/OFL.txt'))
  await copyFile(notices, resolve(outDir, 'notices.txt'))
  await copyFile(resolve(root, '../LICENSE'), resolve(outDir, 'LICENSE.txt'))
  // Only the entry page, static assets and credits may leave the staging directory.
  const top = (await readdir(outDir)).sort()
  if (top.join('|') !== 'LICENSE.txt|assets|fonts|index.html|notices.txt') throw Error('Unexpected static output')
  // Check the files on disk, including omissions, additions and substitutions.
  if (emitted.size !== art.size) throw Error('Incomplete illustration bundle')
  for (const entry of await readdir(resolve(outDir, 'assets'), { withFileTypes: true })) {
    if (!entry.isFile()) throw Error('Unexpected asset type')
    if (/^(index-[\w-]+\.(js|css)|(goudy|hanken)-[\w-]+\.woff2)$/.test(entry.name)) continue
    const file = 'assets/' + entry.name
    if (!emitted.get(file)?.equals(await readFile(resolve(outDir, file)))) throw Error('Unexpected bundled asset')
    emitted.delete(file)
  }
  if (emitted.size) throw Error('Missing bundled illustration')
}
