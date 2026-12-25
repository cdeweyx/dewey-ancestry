import { defineConfig } from 'vite'
export default defineConfig({
  root: 'app',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, target: ['chrome120', 'safari17'], assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  // While working on the app, the data, pictures and maps come from a site that's already built and running.
  server: { port: 5190, strictPort: false, proxy: Object.fromEntries(['data', 'img', 'parts', 'phone', 'alive'].map((x) => [`/${x}`, { target: process.env.DEWEY_SITE ?? 'http://localhost:4320', changeOrigin: true }])) },
})
