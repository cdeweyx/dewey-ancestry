import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
// Keep the notices with the vendor code even when someone copies just a chunk.
export const configFor = (notices: string) => defineConfig({
  root: 'app',
  base: './',
  build: {
    outDir: '../dist', emptyOutDir: true, target: ['chrome120', 'safari17'], assetsInlineLimit: 0, modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        comments: { legal: true },
        banner: (chunk) => chunk.moduleIds.some((id) => /node_modules\/|^\0(vite|rolldown)\//.test(id)) ? `/*!\n${notices}*/` : '',
      },
    },
  },
  // While working on the app, the data, pictures and maps come from a site that's already built and running.
  server: { port: 5190, strictPort: false, proxy: Object.fromEntries(['data', 'img', 'parts', 'phone', 'alive'].map((x) => [`/${x}`, { target: process.env.DEWEY_SITE ?? 'http://localhost:4320', changeOrigin: true }])) },
})

export default defineConfig(() => configFor(readFileSync(new URL('./app/public/notices.txt', import.meta.url), 'utf8')))
