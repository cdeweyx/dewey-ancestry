import { defineConfig } from 'vite'
export default defineConfig({
  root: 'app',
  base: './',
  build: { outDir: '../dist', emptyOutDir: true, target: ['chrome120', 'safari17'], assetsInlineLimit: 0, modulePreload: { polyfill: false } },
  server: { port: 5190, strictPort: false },
})
