// Run after node demo/build.mjs, with the repo's Node and shared browser.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { readFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { chromium, webkit } from 'playwright'
import { events, scenes, story } from './letter.ts'
import { places } from './places.ts'
import { buildKin } from '../app/src/views/tree/kin.ts'
import { treeLayout } from '../app/src/views/tree/layout.ts'
import { phoneLayout } from '../app/src/views/tree/phone.ts'
import { search } from '../app/src/data/search.ts'

// Node needs just the addresses. Below, both browsers decode the built assets.
const hook = registerHooks({
  load(url, context, next) {
    if (url.endsWith('.webp')) return { format: 'module', shortCircuit: true, source: 'export default import.meta.url' }
    return next(url, context)
  },
})
const { family, branches, relatives, atlas, index } = await import('./people.ts')
hook.deregister()
assert.equal(family.shown.length, 20)
for (const p of family.shown) {
  assert(p.pictures[0].face[0].src)
  assert(p.story.text.length > 65)
  assert(p.places.length && events.some(x => x.people.includes(p.id)))
  for (const s of p.spouses) assert(family.get(s).spouses.includes(p.id))
  for (const q of p.parents) assert(family.children(q.id).includes(p))
}
for (const item of [...Object.values(scenes), ...events]) {
  assert(atlas.byId.get(item.place).stays.length)
  for (const id of item.people) assert(family.get(id))
}
for (const event of events) {
  for (const id of event.present) {
    assert(event.people.includes(id))
    assert(atlas.byId.get(event.place).stays.some(s => s.person.id === id))
  }
}
for (const s of story) assert(scenes[s.art])
// The chronology also mentions absent relatives. Don't convert every mention into a visit.
for (const [place, people] of Object.entries({wall:['sansa','jon','benjen'], riverrun:['ned','arryn','catelyn','lysa'], capital:['catelyn','jon']})) {
  for (const id of people) assert(atlas.byId.get(place).stays.some(s => s.person.id === id))
}
assert(!atlas.byId.get('wall').stays.some(s => s.person.id === 'bran'))
for (const [name, id] of [['Ned','ned'], ['Bran','bran'], ['Blackfish','brynden'], ['Aegon','jon']])
  assert(search(index, name).some(h => h.person.id === id))

for (const root of Object.keys(branches)) {
  const k = buildKin(relatives(root))
  assert.equal(k.you.person.id, root)
  const expected = { sansa: ['ned','catelyn'], jon: ['rhaegar','lyanna'], robin: ['arryn','lysa'] }
  assert.deepEqual(k.parents(k.you.person).map(p => p.id), expected[root])
  const desktop = treeLayout(k, { width: 1440, height: 900, top: 92, bottom: 96, side: 28 })
  for (const drawing of [desktop, ...[320,375,393,430].map(width => phoneLayout(k, { width, text: 1, top: 84, bottom: 4 }, null))]) {
    const nodes = new Map(drawing.nodes.map(n => [n.key,n.id]))
    assert.equal(nodes.size, drawing.nodes.length)
    const seen = new Set()
    for (const link of drawing.links) {
      if (link.is !== 'family') continue
      for (const child of link.kids) {
        const p = family.get(nodes.get(child))
        if (!p) continue
        for (const parent of link.parents) {
          assert(p.parents.some(q => q.id === nodes.get(parent)), 'A line implies an incorrect parent')
          if (p.id === root) seen.add(nodes.get(parent))
        }
      }
    }
    assert.deepEqual(seen, new Set(expected[root]))
  }
}
console.log('Profiles, scenes, timeline, search and parent links passed')

const base = 'http://localhost/edition/'
const readme = 'https://github.com/cdeweyx/dewey-ancestry#readme'
const licenses = ['LICENSE.txt','notices.txt','fonts/OFL.txt']
const originals = ['LICENSE','app/public/notices.txt','app/public/fonts/OFL.txt']
const legal = await Promise.all(originals.map(async (src,i) => {
  const content = await readFile(new URL('../'+src, import.meta.url), 'utf8')
  assert.equal(await readFile(new URL('../.context/tmp/winterfell/'+licenses[i], import.meta.url), 'utf8'),content)
  return content
}))
const mime = { '.txt':'text/plain', '.html':'text/html', '.webp':'image/webp', '.svg':'image/svg+xml', '.css':'text/css', '.js':'application/javascript', '.woff2':'font/woff2' }
const routes = [
  '', 'tree', 'tree/everyone', 'tree/jon', 'tree/robin', 'tree/fan', 'tree/fan/jon', 'tree/fan/robin',
  'places', 'artifacts', 'timeline', 'summary',
  ...family.shown.map(p => 'person/'+p.id),
  ...Object.keys(scenes).map(k => 'artifacts/'+k),
  ...Object.keys(places).flatMap(k => ['places/'+k, 'home/'+k]),
  ...events.flatMap((_,i) => ['timeline/'+(i+1), 'home/event-'+(i+1)]),
  ...story.map((_,i) => 'summary/'+(i+1)),
]

for (const engine of [webkit, chromium]) {
  const browser = await engine.launch()
  const errors = []
  try {
    const context = await browser.newContext()
    let page
    async function fresh(width,height) {
      if (page) await page.close()
      page = await context.newPage()
      await page.setViewportSize({width,height})
      page.setDefaultTimeout(4500)
      page.on('pageerror', e => errors.push(e.name+' '+e.message.slice(0,125)))
      page.on('console', m => { if (m.type() === 'error') errors.push('console error') })
      await page.goto(base+'index.html')
    }
    // Fulfill only requests for the built page and its assets. No server or outbound traffic.
    const serve = async r => {
      const url = r.request().url()
      const file = url === base && r.request().isNavigationRequest() ? 'index.html' : url.slice(base.length)
      if (!url.startsWith(base) || !licenses.includes(file) && !/^(index\.html|assets\/tree-[\w-]+\.svg|assets\/[\w-]+\.(css|js|woff2|webp))$/.test(file)) {
        errors.push('unexpected request')
        return r.abort()
      }
      const body = await readFile(new URL('../.context/tmp/winterfell/'+file, import.meta.url))
      if (/\.(js|css|html)$/.test(file)) {
        if (file.endsWith('.js')) assert(body.toString().includes(legal[1]))
        const code = body.toString().replaceAll('http://www.w3.org/', '').replace(readme, '')
        assert(!/https?:\/\/|localhost|\/alive|navigator\.share|localStorage|WebSocket|fetch\(/i.test(code))
      }
      return r.fulfill({ body, contentType: mime[extname(file)] })
    }
    await context.route('**/*', serve)
    for (const route of ['', '#/tree/fan']) {
      const preview = await context.newPage()
      await preview.goto(base + route)
      const link = preview.locator('link[rel~="icon"]')
      assert.equal(await link.count(), 1)
      assert.equal(await link.getAttribute('type'), 'image/svg+xml')
      assert.match(await link.getAttribute('href'), /^\.\/assets\/tree-[\w-]+\.svg$/)
      await link.evaluate(async el => {
        const image = new Image()
        image.src = el.href
        await image.decode()
      })
      await preview.close()
    }
    const go = async path => {
      await page.evaluate(async path => {
        if (location.hash !== '#/'+path) {
          const done = new Promise(ok => addEventListener('hashchange',ok,{once:true}))
          location.hash = '#/'+path
          await Promise.race([done, new Promise((_,reject) => setTimeout(() => reject(new Error('Route timed out: '+path)), 3000))])
        }
        await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
        await document.fonts.ready
      }, path)
    }
    async function phone() {
      page = await browser.newPage({ viewport: {width:393,height:852}, deviceScaleFactor:2, isMobile:true, hasTouch:true })
      page.setDefaultTimeout(4500)
      await page.route('**/*', serve)
      await page.goto(base+'index.html')
    }
    // A portrait can be opaque while the canvas still draws a continuation line
    // through its name. Check the whole row, including the unfocused parent.
    async function checkRows(target) {
      await page.evaluate(async id => {
        await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))
        const focus = document.activeElement
        if (id && (focus.dataset.key !== id || !focus.matches('.tree-p:focus-visible')))
          throw Error('Expected focus on '+id)
        const tree = document.querySelector('.v-tree').getBoundingClientRect()
        const canvas = document.querySelector('.tree-lines'), box = canvas.getBoundingClientRect()
        const sx = canvas.width / box.width, sy = canvas.height / box.height
        const top = Math.max(tree.top, document.querySelector('nav.pair').getBoundingClientRect().bottom)
        const back = document.querySelector('.tree-back.is-on')
        const bottom = Math.min(tree.bottom, back?.getBoundingClientRect().top ?? innerHeight,
          document.querySelector('nav.views').getBoundingClientRect().top)
        const inside = (r,pad = 0) => r.left >= tree.left+pad && r.right <= tree.right-pad &&
          r.top >= top+pad && r.bottom <= bottom-pad
        if (back) {
          const b = back.getBoundingClientRect()
          if (b.bottom > tree.bottom + 1 || document.elementFromPoint(b.x+b.width/2,b.bottom-3)?.closest('button') !== back)
            throw Error('Clipped Back control at '+innerWidth+'x'+innerHeight)
        }
        for (const node of document.querySelectorAll('.is-tall .tree-p')) {
          const label = node.querySelector('.tree-words').getBoundingClientRect()
          const ink = canvas.getContext('2d').getImageData(Math.round((label.left-box.left)*sx),
            Math.round((label.top-box.top)*sy), Math.floor(label.width*sx), Math.floor(label.height*sy))
          if (ink.data.some((value,i) => i%4 === 3 && value))
            throw Error('Connector crosses '+node.dataset.key+' at '+innerWidth+'x'+innerHeight)
          const face = node.querySelector('.tree-face').getBoundingClientRect()
          if (id === 'rickard' && innerWidth === 390 && innerHeight === 568 && !inside(label))
            throw Error('Moving to the top row clipped '+node.dataset.key)
          const css = getComputedStyle(node), parts = [face,label]
          if (id && node === focus) {
            const ring = parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset)
            const button = node.getBoundingClientRect()
            if (!(ring > 0 && inside(button,ring) && inside(face) && inside(label)))
              throw Error('Clipped focus on '+id+' at '+innerWidth+'x'+innerHeight)
            parts.push(button)
          }
          if (inside(face) && inside(label) && (css.opacity !== '1' || parts.some(r =>
            document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button') !== node)))
            throw Error('Obscured row at '+node.dataset.key+' at '+innerWidth+'x'+innerHeight)
        }
      }, target)
    }
    // Let the keyboard move focus. Locator actions on a portrait can scroll it for us.
    for (const [width,height,sizes] of [
      [375,667,[32,34,16]], [320,568,[32,34,16]], [375,615,[17]], [375,601,[17]], [390,568,[17]], [375,540,[17]],
    ]) {
      for (const size of sizes) {
        await fresh(width,height)
        if (size !== 17) await page.evaluate(px => document.documentElement.style.fontSize = px+'px', size)
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize), size+'px')
        await page.waitForFunction(big => document.documentElement.hasAttribute('data-large') === big, size > 22)
        // At the default size, go straight up to the top row.
        const across = size === 17 ? [] : [['Right','robb'],['Right','arya'],['Left','robb'],['Left','sansa']]
        for (const [root,steps] of [
          ['sansa', [...across,
            ['Up','ned'],['Up','rickard'],['Right','hoster'],['Down','catelyn'],['Down','arya']]],
          ['jon', [['Up','rhaegar'],['Right','lyanna'],['Left','rhaegar'],['Up','rickard'],['Down','lyanna'],['Down','jon']]],
          ['robin', [['Up','arryn'],['Right','lysa'],['Left','arryn'],['Up','hoster'],['Down','lysa'],['Down','robin']]],
        ]) {
          await go(root === 'sansa' ? 'tree' : 'tree/'+root)
          await page.locator('.tree-p').first().waitFor()
          await checkRows()
          // Stop partway through the old 40px fade, then return to the original pan.
          if (root === 'sansa' && (height === 540 || size === 34)) {
            const tree = page.locator('.v-tree')
            const start = await tree.evaluate(t => {
              const y = t.scrollTop
              t.style.scrollSnapType = 'none'
              t.scrollTop = t.scrollHeight - t.clientHeight - 20
              return y
            })
            await checkRows()
            await tree.evaluate((t,y) => { t.scrollTop = y; t.style.scrollSnapType = '' }, start)
          }
          for (const [key,target] of [['Tab',root], ...steps]) {
            await page.keyboard.press(key === 'Tab' ? key : 'Arrow'+key)
            await checkRows(target)
            if (target === 'ned' && size === 32) {
              const position = () => page.locator('.v-tree').evaluate(t => [t.scrollLeft,t.scrollTop])
              const before = await position()
              await page.keyboard.press('Enter')
              await page.waitForURL('**/index.html#/person/ned')
              await page.goBack()
              await page.waitForFunction(() => document.activeElement.dataset.key === 'ned')
              assert.deepEqual(await position(), before, 'restore tree pan after profile')
            }
          }
        }
      }
    }
    // Start outside the bar. A locator click or focus on the destination
    // could hide a clipped keyboard target by scrolling it into view.
    for (const [width,height] of [[375,667],[320,568]]) {
      for (const large of [true,false]) {
        await phone()
        await page.setViewportSize({width,height})
        const tabs = page.locator('nav.views a')
        await page.evaluate(big => { document.documentElement.style.fontSize = big ? '212.5%' : '' },large)
        await page.waitForFunction(big => document.documentElement.hasAttribute('data-large') === big,large)
        for (const reverse of [false,true]) {
          await go('tree/fan')
          const start = reverse ? page.locator('nav.pair a').first() : page.locator('.fan-parents a').last()
          await start.focus()
          const top = await page.locator('.diagram').evaluate(d => d.scrollTop)
          const key = (reverse ? 'Shift+' : '') + (engine === webkit ? 'Alt+Tab' : 'Tab')
          const bar = page.locator('nav.views')
          for (let step = 0; step < 6; step++) {
            const before = await bar.evaluate(el => el.scrollLeft)
            await page.keyboard.press(key)
            const tab = tabs.nth(reverse ? 5-step : step)
            assert(await tab.evaluate((a,{top,before,step}) => {
              const bar = a.parentElement.getBoundingClientRect(), r = a.getBoundingClientRect()
              const css = getComputedStyle(a)
              const ring = Math.max(0, parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset))
              return a.matches(':focus-visible') && css.outlineStyle !== 'none' &&
                r.left-ring >= Math.max(0,bar.left) && r.right+ring <= Math.min(innerWidth,bar.right) &&
                r.top-ring >= Math.max(0,bar.top) && r.bottom+ring <= Math.min(innerHeight,bar.bottom) &&
                (!step || Math.abs(a.parentElement.scrollLeft - before) <= r.width + 1) &&
                document.querySelector('.diagram').scrollTop === top
            },{top,before,step}), width+' '+large+' '+key+' focus on '+await tab.textContent())
          }
          const destination = await page.evaluate(() => document.activeElement.hash)
          await page.keyboard.press('Enter')
          await page.waitForURL('**/index.html'+destination)
        }
        await page.close()
      }
    }
    console.log(engine.name(), 'forward and reverse view focus passed')
    await phone()
    for (const [width,height] of [[320,568], [375,667]]) {
      await page.setViewportSize({width,height})
      for (const [path, selector] of [['', '.winterfell .pin'], ['', '.wall .pin'], ['timeline/3', 'a[href="#/home/event-3"]']]) {
        for (const input of ['tap','Enter']) {
          await go(path)
          const link = page.locator(selector)
          if (input === 'tap') await link.tap()
          else await link.press('Enter')
          await page.locator('.note .dismiss').waitFor()
          assert(await page.evaluate(() => {
            const title = document.querySelector('.note h1')
            const text = document.querySelector('.note .dw-story').getBoundingClientRect()
            return title === document.activeElement && title.getBoundingClientRect().top >= 0 &&
              text.bottom <= document.querySelector('.reader').getBoundingClientRect().bottom
          }), width+' '+input+' '+selector+' must reveal the selection')
          assert(await page.evaluate(() => {
            const pin = document.querySelector('.pin[aria-current]').getBoundingClientRect()
            return pin.top >= 0 || document.querySelector('.note').getBoundingClientRect().top <= 12
          }), 'a strip of unrelated pins should not sit above the note')
          if (!path) {
            await page.getByLabel('Close selection').click()
            await page.waitForFunction(selector => document.activeElement === document.querySelector(selector), selector)
            await page.locator(selector).click({trial:true})
          }
        }
      }
    }
    await page.setViewportSize({width:320,height:568})
    await go('')
    await page.locator('.reader').evaluate(r => r.scrollTop = 100)
    await page.locator('.winterfell .pin').tap()
    for (const repeat of [false, true]) {
      if (repeat) await page.goForward()
      await page.locator('.note .dismiss').waitFor()
      await page.goBack()
      await page.waitForFunction(() => document.activeElement.matches('.winterfell .pin'))
      assert.equal(await page.locator('.reader').evaluate(r => r.scrollTop), 100)
    }
    await go('tree')
    await page.locator('[data-key="sansa"] .tree-face').waitFor()
    const center = await page.evaluate(() => {
      const bounds = selector => document.querySelector(selector).getBoundingClientRect()
      const top = document.querySelector('nav.pair').getBoundingClientRect().bottom
      const bottom = bounds('nav.views').top
      for (const node of document.querySelectorAll('.tree-p')) {
        const face = node.querySelector('.tree-face').getBoundingClientRect()
        const words = node.querySelector('.tree-words').getBoundingClientRect()
        if (face.top < top || words.bottom > bottom ||
            document.elementFromPoint(face.x + face.width/2,face.y + face.height/2)?.closest('button') !== node)
          throw Error('Obscured tree portrait or label: '+node.dataset.key)
      }
      const face = bounds('[data-key="sansa"] .tree-face')
      return [face.x + face.width/2, face.y + face.height/2]
    })
    await page.touchscreen.tap(...center)
    await page.waitForURL('**/index.html#/person/sansa')
    // Tapping the focused top row must still activate it when the tap clears focus.
    await page.setViewportSize({width:375,height:615})
    await go('tree')
    await page.locator('.tree-p').first().waitFor()
    for (const key of ['Tab','ArrowUp','ArrowUp']) await page.keyboard.press(key)
    const face = await page.locator('.tree-p:focus-visible .tree-face').boundingBox()
    await page.touchscreen.tap(face.x + face.width/2, face.y + face.height/2)
    await page.waitForURL('**/index.html#/person/rickard')
    for (const [width,height,root] of [[375,667,'sansa'],[390,844,'jon'],[320,568,'robin']]) {
      await page.setViewportSize({width,height})
      await go('tree/fan'+(root === 'sansa' ? '' : '/'+root))
      const parents = page.locator('.fan-parents a')
      const ids = family.get(root).parents.map(p => p.id)
      assert.deepEqual(await parents.evaluateAll(as => as.map(a => a.hash.slice(9))),ids)
      for (const a of await parents.all()) await a.tap({trial:true})
      await parents.first().tap()
      await page.waitForURL('**/index.html#/person/'+ids[0])
    }
    // Keep the gesture checks below WebKit's limit on rapid navigations.
    await page.close()
    await phone()
    // A touch near a portrait can produce a click on its button instead of the painted arc.
    const mapped = await page.locator('.witnesses a').evaluateAll(links => links.map(a =>
      [a.parentElement.parentElement.querySelector('.pin').hash.split('/').at(-1), a.hash.slice(9)]))
    assert(mapped.length >= 4)
    for (const [place,id] of mapped) assert(atlas.byId.get(place).stays.some(s => s.person.id === id))
    await page.locator('.winterfell a[href="#/person/sansa"]').tap()
    await page.locator('.profile .return').tap()
    await page.waitForFunction(() => document.activeElement?.closest('.winterfell .witnesses'))
    for (const [path,x,y,id] of [
      ['tree/fan/jon',211,375,'lyanna'], ['tree/fan/jon',208,398,'lyanna'], ['tree/fan/jon',216,370,'lyanna'],
      ['tree/fan/jon',123,375,'rhaegar'], ['tree/fan/jon',210,335,'rickard'],
      ['tree/fan',241,375,'catelyn'], ['tree/fan/robin',211,375,'lysa'],
    ]) {
      await go(path)
      await page.touchscreen.tap(x,y)
      await page.locator('.tree-card').tap()
      await page.waitForURL('**/index.html#/person/'+id)
    }
    await go('tree/fan/jon')
    await page.touchscreen.tap(182,375)
    await page.waitForURL('**/index.html#/person/jon')
    await go('tree/fan/jon')
    const portrait = page.locator('.tree-p[data-key="jon"]')
    // Simulate a stray compatibility click after a gesture, even if the browser omits it.
    await portrait.evaluate(el => {
      const send = (type, x = 182, id = 1) => el.dispatchEvent(new PointerEvent(type, {
        bubbles:true, pointerType:'touch', pointerId:id, isPrimary:id === 1, clientX:x, clientY:375,
      }))
      for (const gesture of ['cancel','drag','multitouch']) {
        send('pointerdown')
        if (gesture === 'drag') send('pointermove',211)
        if (gesture === 'multitouch') { send('pointerdown',211,2); send('pointerup',211,2) }
        send(gesture === 'cancel' ? 'pointercancel' : 'pointerup')
        if (el.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:182,clientY:375}))) throw Error(gesture)
      }
    })
    await portrait.press('ArrowRight')
    await page.keyboard.press('Enter')
    await page.waitForURL('**/index.html#/person/lyanna')
    await page.setViewportSize({width:1440,height:900})
    await go('tree/fan/jon')
    await page.touchscreen.tap(780,585)
    await page.waitForURL('**/index.html#/person/lyanna')
    // A touch may never produce a click. Unrelated activations must still reach their own button.
    for (const viewport of [{width:1440,height:900}, {width:393,height:852}]) {
      await page.setViewportSize(viewport)
      const interrupted = ['cancel','drag'].flatMap(gesture => ['before','after','reuse'].map(order => ({gesture,order})))
      for (const scenario of [...interrupted,'omitted','cancelled','drag','other ID','mouse','distant legacy','expired legacy','near legacy','interleaved','delayed']) {
        await go('tree/fan/jon')
        await page.evaluate(async scenario => {
          const host = document.querySelector('.tree-host')
          const a = host.querySelector('.tree-p[data-key="jon"]'), c = host.querySelector('.tree-p[data-key="rickard"]')
          const at = el => {
            const r = el.getBoundingClientRect()
            return { clientX:r.x+r.width/2, clientY:r.y+r.height/2, bubbles:true, cancelable:true }
          }
          const start = at(a), other = at(c)
          const send = (el,type,id,point,pointerType = 'touch') => el.dispatchEvent(new PointerEvent(type, {
            ...point, pointerId:id, pointerType, isPrimary:true, detail:type === 'click' ? 1 : 0,
          }))
          send(a,'pointerdown',7,start)
          if (scenario.gesture) {
            const release = {...start, clientX:start.clientX+8}
            if (scenario.gesture === 'cancel') send(a,'pointercancel',7,start)
            else { send(a,'pointermove',7,release); send(a,'pointerup',7,release) }
            const id = scenario.order === 'reuse' ? 7 : 8
            send(c,'pointerdown',id,other)
            if (scenario.order !== 'before') send(c,'pointerup',id,other)
            if (id === 8) {
              await new Promise(resolve => setTimeout(resolve,80))
              if (send(a,'click',7,start)) throw Error('Stale click reached the portrait before the new click')
            }
            if (scenario.order === 'before') send(c,'pointerup',id,other)
            send(a,'click',id,start)
            return
          }
          if (scenario === 'drag') send(a,'pointermove',7,other)
          send(a,scenario === 'cancelled' ? 'pointercancel' : 'pointerup',7,start)
          if (scenario === 'interleaved' || scenario === 'delayed') {
            send(c,'pointerdown',8,other)
            if (scenario === 'interleaved') send(host,'click',7,start)
            send(c,'pointerup',8,other)
            if (scenario === 'delayed') send(host,'click',7,start)
            send(a,'click',8,other)
          } else if (scenario === 'near legacy') {
            send(c,'pointerdown',8,other)
            send(c,'pointerup',8,other)
            a.dispatchEvent(new MouseEvent('click',{...other, clientX:other.clientX-13, clientY:other.clientY-13, detail:1}))
          } else if (scenario.endsWith('legacy')) {
            const expired = scenario === 'expired legacy'
            if (expired) await new Promise(resolve => setTimeout(resolve,500))
            c.dispatchEvent(new MouseEvent('click',{...(expired ? start : other), detail:1}))
          } else if (scenario === 'mouse') send(c,'click',7,start,'mouse')
          else send(c,'click',9,scenario === 'other ID' ? start : other)
        },scenario)
        await page.waitForURL('**/index.html#/person/rickard')
      }
    }
    console.log(engine.name(), 'fan touch passed')
    await fresh(375,667)
    await page.evaluate(() => document.documentElement.style.fontSize = '212.5%')
    await page.waitForSelector('html[data-large]')
    await go('tree/fan')
    const parent = page.locator('.fan-parents a').last()
    await parent.scrollIntoViewIfNeeded()
    const offset = await page.locator('.diagram').evaluate(el => el.scrollTop)
    assert(offset > 0)
    await parent.click()
    await page.locator('.profile').waitFor()
    await page.goBack()
    await page.waitForFunction(() => document.activeElement.matches('.fan-parents a:last-child'))
    assert(await parent.evaluate((el,offset) => {
      const diagram = el.closest('.diagram')
      const box = diagram.getBoundingClientRect(), link = el.getBoundingClientRect()
      return Math.abs(diagram.scrollTop - offset) < 2 && link.top >= box.top && link.bottom <= box.bottom
    },offset), 'the focused parent should return inside the scrolled Fan')

    await fresh(393,852)
    await go('timeline')
    await page.locator('.chapter').nth(8).focus()
    // WebKit uses Option-Tab to include links in keyboard navigation.
    await page.keyboard.press(engine === webkit ? 'Alt+Tab' : 'Tab')
    const opener = await page.evaluateHandle(() => document.activeElement)
    assert(await opener.evaluate(el => el.matches('.illustration a') && document.querySelector('.dw-find').getBoundingClientRect().bottom < 0))
    for (const cancel of ['Escape','Back']) {
      await page.keyboard.press('/')
      await page.getByRole('searchbox').waitFor()
      if (cancel === 'Escape') await page.keyboard.press('Escape')
      else await page.goBack()
      await page.waitForFunction(el => document.activeElement === el, opener)
      assert(await opener.evaluate(el => {
        const r = el.getBoundingClientRect()
        return r.top >= 0 && r.bottom <= document.querySelector('.reader').getBoundingClientRect().bottom
      }))
    }
    await go('person/arya')
    await page.locator('.dw-find').click()
    await page.getByRole('searchbox').fill('Arya')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement.matches('.profile h1'))
    assert.equal(new URL(page.url()).hash,'#/person/arya')
    console.log(engine.name(), 'scroll and focus returns passed')
    const check = async path => {
      await go(path)
      if (await page.locator('.above').count()) {
        const markers = await page.locator('.above .pin, .witnesses a').evaluateAll(links =>
          links.filter(a => a.offsetWidth).map(a => ({ name:a.innerText, box:a.getBoundingClientRect().toJSON() })))
        assert(markers.length > Object.keys(places).length)
        for (const [i, {name,box:a}] of markers.entries()) for (const {name:other,box:b} of markers.slice(i+1)) {
          assert(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,
            path + ' map overlap: ' + name + ' / ' + other)
        }
      }
      const report = await page.evaluate(async ({readme,base,licenses}) => {
        const reader = document.querySelector('.reader')
        const nav = document.querySelector('nav.views')
        const imgs = [...document.images].filter(i => !i.closest('dialog'))
        for (const i of imgs) i.loading = 'eager'
        await Promise.all(imgs.map(i => Promise.race([
          i.decode(), new Promise((_,reject) => setTimeout(() => reject(new Error('image decode timeout')),3000)),
        ])))
        return {
          branding: document.querySelector('header small').textContent === 'Unofficial demo' &&
            !/stylized map|unofficial fan demo/i.test(document.body.textContent),
          picker: !!document.querySelector('.diagram select'),
          framing: /spoilers|TV series/i.test(document.querySelector('main').innerText),
          clipped: [...document.querySelectorAll('nav.pair, header > button, .note, .pin, .witnesses a')].some(el => {
            const r = el.getBoundingClientRect()
            return r.left < -1 || r.right > innerWidth + 1
          }),
          width: reader.scrollWidth - reader.clientWidth,
          heading: !!document.querySelector('h1')?.textContent.trim(),
          nav: nav.querySelectorAll('a').length,
          last: nav.lastElementChild.textContent,
          overlap: reader.getBoundingClientRect().bottom > nav.getBoundingClientRect().top,
          still: !document.querySelector('audio, video') && !document.getAnimations().some(a => a.effect?.target?.closest('main')),
          links: !document.querySelector('link[rel~="preconnect"],link[rel~="dns-prefetch"],link[rel~="prefetch"]') &&
            [...document.links].every(a => {
              const url = new URL(a.href)
              if (a.matches('.about-text h2 a')) return url.href === readme
              if (licenses.some(file => url.href === base + file)) return true
              return url.href === base + 'index.html' + url.hash && url.hash.startsWith('#/')
            }),
        }
      }, {readme,base,licenses})
      assert(report.branding && !report.picker && !report.framing && !report.clipped && report.width <= 1 && report.heading && report.nav === 6 && report.last === 'Story' && !report.overlap && report.still && report.links, path+' '+JSON.stringify(report))
      assert.deepEqual(errors, [], path+' '+errors.join(', '))
    }
    for (const [width,height] of [[1440,900],[393,852]]) {
      // Keep rapid synthetic navigations below the browser's history limit.
      for (let i = 0; i < routes.length; i += 35) {
        await fresh(width,height)
        for (const path of routes.slice(i,i+35)) await check(path)
      }
      await fresh(width,height)
      // Back dismisses a dialog before leaving its page. Cancel must consume
      // the same step, and choosing a result must replace it.
      await go('artifacts')
      await page.locator('.plates a').first().click()
      await page.getByLabel('Enlarge illustration').click()
      await page.goBack()
      await page.waitForFunction(() => !document.querySelector('dialog[open]'))
      assert.equal(new URL(page.url()).hash, '#/artifacts/sansa')
      await page.goBack()
      await page.waitForURL('**/index.html#/artifacts')
      for (const cancel of ['Back','Escape','Close search']) {
        await go('summary/5')
        await go('summary/6')
        const y = await page.locator('.reader').evaluate(r => { r.scrollTop = 140; return r.scrollTop })
        await page.keyboard.press('/')
        await page.getByRole('searchbox').waitFor()
        if (cancel === 'Back') await page.goBack()
        else if (cancel === 'Escape') await page.keyboard.press('Escape')
        else await page.getByLabel(cancel).click()
        await page.waitForFunction(() => document.activeElement.matches('.dw-find'))
        assert.equal(new URL(page.url()).hash, '#/summary/6')
        assert.equal(await page.locator('.reader').evaluate(r => r.scrollTop), y)
        await page.goBack()
        await page.waitForURL('**/index.html#/summary/5')
      }
      for (const arrow of [false,true]) {
        await page.locator('.dw-find').click()
        await page.getByRole('searchbox').fill('Arya')
        if (arrow) await page.keyboard.press('ArrowDown')
        await page.keyboard.press('Enter')
        await page.waitForURL('**/index.html#/person/arya')
        await page.waitForFunction(() => document.activeElement.matches('.profile h1'))
        await page.goBack()
        await page.waitForURL('**/index.html#/summary/5')
        await page.waitForFunction(() => document.activeElement.matches('.dw-find'))
        assert.equal(await page.locator('dialog[open]').count(), 0)
      }
      await go('')
      const era = page.getByLabel('Time in the story')
      await era.focus()
      assert(await era.evaluate(el => {
        const right = document.querySelector('.eras a:last-child').getBoundingClientRect()
        const icon = document.querySelector('.era .icon').getBoundingClientRect()
        return right.left - icon.right > 16 && el.clientHeight >= 44 &&
          parseFloat(getComputedStyle(el.parentElement).outlineOffset) < 0
      }), 'the era disclosure and focus ring should stay inside the picker')
      await go('home/event-12')
      const witness = page.locator('.witnesses a')
      assert.deepEqual(await witness.evaluateAll(links => links.map(a => a.hash)), ['#/person/bran'])
      await witness.focus()
      await page.keyboard.press('Enter')
      await page.locator('.profile').waitFor()
      await page.goBack()
      await page.waitForFunction(() => document.activeElement?.closest('.witnesses'))
      assert.equal(new URL(page.url()).hash, '#/home/event-12')
      await go('timeline')
      assert.deepEqual(await page.locator('.chapter h2').allTextContents().then(xs => xs.map(x => x.trim())), events.map(e => e.title))
      assert(await page.locator('.illustration img').first().evaluate(img => img.getBoundingClientRect().bottom < document.querySelector('.reader').clientHeight))
      const chapter = page.locator('.chapter').nth(7)
      await chapter.evaluate(el => el.scrollIntoView({block:'center'}))
      const position = await page.locator('.reader').evaluate(r => r.scrollTop)
      await chapter.click()
      await page.waitForURL('**/index.html#/timeline/8')
      await page.getByRole('heading', {name:events[7].title, level:1}).waitFor()
      assert.deepEqual(await page.locator('main a[href^="#/person/"]').evaluateAll(as => as.map(a => a.hash.slice(9)).sort()), [...events[7].people].sort())
      await page.goBack()
      await page.waitForFunction(() => document.activeElement?.hash === '#/timeline/8')
      assert(Math.abs(await page.locator('.reader').evaluate(r => r.scrollTop) - position) < 4)
      await go('tree')
      await page.getByRole('link',{name:'Everyone',exact:true}).click()
      const all = page.locator('.directory a')
      await all.first().waitFor()
      assert.deepEqual(new Set(await all.evaluateAll(links => links.map(a => a.hash.slice(9)))), new Set(family.shown.map(p => p.id)))
      // At every scroll position, the visible part of the list must start
      // below Tree/Fan and finish above the bottom navigation.
      await page.evaluate(() => {
        const reader = document.querySelector('.reader')
        reader.scrollTop = (reader.scrollHeight - reader.clientHeight) / 2
      })
      const clear = await page.evaluate(() => {
        const bounds = selector => document.querySelector(selector).getBoundingClientRect()
        const reader = bounds('.reader')
        return document.querySelector('.reader').scrollTop > 0 &&
          reader.top >= bounds('nav.pair').bottom && reader.bottom <= bounds('nav.views').top
      })
      assert(clear, 'Everyone must have its own scroll area')
      const middle = Math.floor(await all.count() / 2)
      await all.nth(middle).focus()
      for (const key of ['Tab', 'Shift+Tab']) {
        const end = key === 'Tab' ? await all.count() - 1 : 0
        for (let i = key === 'Tab' ? middle : await all.count() - 1; i !== end; i += key === 'Tab' ? 1 : -1) {
          // On macOS WebKit, Option+Tab includes links in keyboard navigation.
          await page.keyboard.press(engine === webkit && process.platform === 'darwin' ? 'Alt+' + key : key)
          const visible = await page.evaluate(() => {
            const focused = document.activeElement
            const r = focused.getBoundingClientRect(), area = document.querySelector('.reader').getBoundingClientRect()
            return focused.matches('.directory a') && r.top >= area.top - 1 && r.bottom <= area.bottom + 1 &&
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('a') === focused
          })
          assert(visible, 'focused portrait must be clear of both bars')
        }
      }
      for (const [id, brother] of [['hoster','Brynden Tully'], ['brynden','Hoster Tully']]) {
        await page.locator('.directory a[href="#/person/'+id+'"]').click()
        await page.locator('.row-of', {hasText: brother}).filter({hasText:'Brother'}).waitFor()
        await page.getByRole('button',{name:'Back',exact:true}).click()
        await page.waitForFunction(id => document.activeElement?.hash === '#/person/'+id, id)
      }
      await all.last().focus()
      await all.last().evaluate(a => a.scrollIntoView({block:'center'}))
      const top = await page.locator('.reader').evaluate(r => r.scrollTop)
      await page.keyboard.press('Enter')
      await page.locator('.profile').waitFor()
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.activeElement === [...document.querySelectorAll('.directory a')].at(-1))
      assert(Math.abs(await page.locator('.reader').evaluate(r => r.scrollTop) - top) < 4)
      await go('places')
      for (const id of ['riverrun','wall','winterfell','wall']) {
        await page.locator('.'+id+' .pin').click()
        await page.getByRole('heading',{name:places[id].name, exact:true}).waitFor()
        if (width < 760) assert(await page.evaluate(() => {
          const h = document.querySelector('.atlas h1')
          return h === document.activeElement && h.getBoundingClientRect().top >= 0 &&
            h.getBoundingClientRect().bottom + 60 < document.querySelector('.reader').clientHeight
        }))
      }
      await page.locator('.atlas .people a[href="#/person/sansa"]').click()
      await page.locator('.profile a[href="#/places/wall"]').waitFor()
      await go('tree')
      await page.locator('[data-key="sansa"]').first().click()
      await page.waitForURL('**/index.html#/person/sansa')
      await page.locator('.profile').waitFor()
      await page.keyboard.press('Escape')
      await page.waitForURL('**/index.html#/tree')
      await page.waitForFunction(() => document.activeElement?.dataset.key === 'sansa')
      await go('person/jon')
      await page.locator('.portrait a').click()
      await page.waitForURL('**/index.html#/tree/jon')
      await page.waitForFunction(() => document.querySelector('[data-key="jon"]'))
      await page.getByRole('link',{name:'Fan',exact:true}).click()
      await page.waitForURL('**/index.html#/tree/fan/jon')
      await page.locator('.tree-title', {hasText:'Fan'}).waitFor({state:'attached'})
      await page.keyboard.press('/')
      await page.getByRole('searchbox').fill('Blackfish')
      await page.keyboard.press('Enter')
      await page.waitForURL('**/index.html#/person/brynden')
      await page.locator('nav.views a').last().click()
      await page.locator('.cover').waitFor()
      await page.keyboard.press('ArrowRight')
      await page.waitForURL('**/index.html#/summary/1')
      await page.getByText(story[0].title).waitFor()
      await page.keyboard.press('ArrowRight')
      await page.waitForURL('**/index.html#/summary/2')
      await page.getByText(story[1].title).waitFor()
      await page.keyboard.press('ArrowLeft')
      await page.waitForURL('**/index.html#/summary/1')
      await page.getByText(story[0].title).waitFor()
      await page.locator('.painting').click()
      await page.getByLabel('Enlarge illustration').click()
      await page.keyboard.press('Escape')
      await page.getByText('About',{exact:true}).click()
      const buildLink = page.getByRole('link', { name: 'Build your own tree' })
      assert.equal(await buildLink.getAttribute('href'), readme)
      assert.equal(await buildLink.getAttribute('rel'), 'noreferrer')
      assert.deepEqual(await page.locator('dialog[open] .licenses a').evaluateAll(links => links.map(a => a.getAttribute('href').slice(2))), licenses)
      assert.match(await page.locator('dialog[open]').textContent(), /CC0 and CC BY/)
      await page.keyboard.press('Escape')
      await go('')
      await page.getByLabel('Later').click()
      await page.waitForURL('**/index.html#/home/event-1')
      await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Later')
      await page.getByLabel('Time in the story').selectOption('#/home/event-4')
      await page.waitForURL('**/index.html#/home/event-4')
      await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Time in the story')
      console.log(engine.name(), width, routes.length, 'routes and interactive checks passed')
    }
    // Cross the map's portrait-pair threshold and the side-by-side layout.
    for (const width of [496,497,540,760,761]) {
      await fresh(width,1200)
      for (const [i,event] of events.entries()) {
        if (event.present.length < 2) continue
        await check('home/event-'+(i+1))
        if (width === 540) {
          assert(await page.locator('.era').evaluate(el => {
            const select = el.querySelector('select'), label = el.querySelector('span')
            const gap = el.querySelector('.icon').getBoundingClientRect().left - label.getBoundingClientRect().right
            return label.textContent === select.selectedOptions[0].textContent && gap >= 0 && gap <= 8 &&
              select.clientWidth === el.clientWidth && select.clientHeight >= 44
          }), 'keep the disclosure next to the selected event and the whole center tappable')
          assert.equal(await page.locator('.witnesses a:visible').count(), 2)
          const gap = await page.locator('.witnesses a > span:last-child').evaluateAll(([left,right]) =>
            right.getBoundingClientRect().left - left.getBoundingClientRect().right)
          assert(gap >= 12, event.title+' caption gap '+gap)
          assert(await page.locator('.witnesses a').evaluateAll(links => links.every(a => {
            const r = a.getBoundingClientRect()
            return document.elementFromPoint(r.x + r.width/2, r.y + r.height/2)?.closest('a') === a
          })), 'both portraits must be reachable at '+event.title)
        }
      }
    }
    for (const [width,height] of [[320,568],[375,667],[430,932],[820,960],[844,390],[667,375],[568,320]]) {
      await fresh(width,height)
      for (const large of [false,true]) {
        await page.evaluate(big => { document.documentElement.style.fontSize = big ? '212.5%' : '' },large)
        for (const path of ['', 'home/capital', 'summary', 'summary/3', 'person/sansa', 'places', 'tree', 'tree/everyone', 'tree/fan', 'timeline', 'artifacts']) await check(path)
        await go('person/sansa')
        const inView = await page.evaluate(() => {
          const last = [...document.querySelectorAll('main a')].at(-1)
          last.focus()
          last.scrollIntoView({block:'nearest'})
          const rect = last.getBoundingClientRect()
          return [rect.top,rect.bottom,document.querySelector('nav.views').getBoundingClientRect().top]
        })
        assert(inView[0] >= -1 && inView[1] <= inView[2], 'last profile link '+width+' '+large+' '+inView)
        await page.locator('nav.views a').last().focus()
        await page.keyboard.press('Enter')
        await page.waitForURL('**/index.html#/summary')
      }
      console.log(engine.name(), width, 'normal and double text passed')
    }
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
