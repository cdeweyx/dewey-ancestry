import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { build } from 'vite'

const read = (file: string) => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('production chunks keep software notices after minification', async () => {
  const notices = read('app/public/notices.txt')
  for (const line of ['Jason Miller', 'Kazuhiko Arase', 'VoidZero Inc. and Vite contributors', 'VoidZero Inc. & Contributors', 'Permission is hereby granted', 'THE SOFTWARE IS PROVIDED']) {
    assert.ok(notices.includes(line), line)
  }
  const result = await build({ envDir: false, build: { write: false }, logLevel: 'silent' })
  assert.ok('output' in result)
  const chunks = result.output.filter((item) => item.type === 'chunk')
  const vendors = chunks.filter((chunk) => chunk.moduleIds.some((id) => id.includes('node_modules/') || id.startsWith('\0')))
  assert.ok(vendors.length)
  for (const chunk of vendors) assert.ok(chunk.code.includes(notices), chunk.fileName)
})

test('the standalone page carries the license for its embedded Hanken subset', () => {
  const page = read('host/src/sign-in.html')
  const ofl = read('app/public/fonts/OFL.txt')
  assert.ok(page.includes('data:font/woff2;base64,'))
  assert.ok(page.includes(ofl.slice(ofl.indexOf('Copyright 2021')).replace(/ +$/gm, '').trim()))
})
