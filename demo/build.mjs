// Build only the illustrated edition. No site packer, environment file, public folder or server.
import { build } from 'vite'
import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { look } from '../app/src/views/tree/look.ts'

const root = import.meta.dirname
const outDir = resolve(root, '../.context/tmp/winterfell')
const notices = resolve(root, '../app/public/notices.txt')
const banner = await readFile(notices, 'utf8')
const fonts = resolve(root, '../app/public/fonts')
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
    transform(code, id) {
      if (!id.includes('/app/src/views/tree/')) return
      // Still mode in the shared viewer retains a Web Animations fade on resize.
      // Omit that call here as well as turning off transitions in the demo CSS.
      if (id.endsWith('/tree/stage.ts')) code = code.replace(/^.*this\.host\.animate\(.*$/gm, '')
      return code.replace(fields, 'focusRadius$1')
    },
    generateBundle(_, files) {
      const scripts = Object.values(files).filter(file => file.type === 'chunk')
      if (scripts.length !== 1 || scripts[0].code.includes(center[0]) || scripts[0].code.includes('.animate(')) throw Error('Unexpected viewer code in the static edition')
    },
    // Use the viewer's switcher without discovering or bundling its live views.
    resolveId(id, importer) {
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
