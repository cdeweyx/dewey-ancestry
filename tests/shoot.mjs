// Stills for looking at, never for git: node tests/shoot.mjs <url> <out folder> <engine> <size> <steps…>
// A step is "name@@javascript" (runs in the page, then waits) or "name@@wait 800".
import { chromium, webkit } from 'playwright'
import { mkdirSync } from 'node:fs'
const [, , url, out, engine, size, ...steps] = process.argv
const [w, h, touch] = size.split('x')
mkdirSync(out, { recursive: true })
const b = await (engine === 'webkit' ? webkit : chromium).launch(engine === 'webkit' ? {} : { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: touch ? 2 : 1, hasTouch: !!touch, isMobile: !!touch && engine !== 'webkit' })
  const p = await c.newPage()
  p.on('console', (m) => /error|warning/.test(m.type()) && console.log(m.type(), m.text().slice(0, 300)))
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
  p.on('requestfailed', (r) => !r.url().endsWith('/alive') && console.log('FAILED', r.url().slice(0, 160)))
  await p.goto(url)
  for (const s of steps) {
    const [name, js] = s.split('@@')
    if (js?.startsWith('wait ')) await p.waitForTimeout(+js.slice(5))
    else if (js?.startsWith('tap ')) { await p.locator(js.slice(4)).first().click({ timeout: 5000 }); await p.waitForTimeout(1600) }
    else if (js?.startsWith('type ')) { await p.keyboard.type(js.slice(5)); await p.waitForTimeout(400) }
    else if (js) { console.log(name, JSON.stringify(await p.evaluate(js)) ?? ''); await p.waitForTimeout(1600) }
    if (!name.startsWith('-')) await p.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 78, scale: 'css' })
  }
} finally { await b.close() }
