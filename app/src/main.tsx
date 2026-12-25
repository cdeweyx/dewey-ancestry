import './ui/twice.ts'
import { render } from 'preact'
import { App } from './app.tsx'
import { watchTheDoor, watchTheVisit } from './door.ts'
import { watchForNews } from './news.ts'
import { onThisMac, Phone } from './ui/phone.tsx'
import { buildFamily } from './data/family.ts'
import type { Site } from './data/types.ts'
import { openViews } from './route.ts'
import { shown } from './views/load.ts'
import './styles/base.css'
import './styles/site.css'
import './styles/motion.css'
import './styles/page.css'
import './styles/cover.css'
import './styles/design.css'
import './styles/system.css'
import './styles/panel.css'

const root = document.getElementById('root')!
const FIRST = '<p class="first-say sr" role="status">Opening the family…</p><div class="mist is-top" aria-hidden="true"></div><div class="mist is-foot" aria-hidden="true"></div>'

document.documentElement.dataset.app = '' // it's here, so first.js can stop waiting
watchTheDoor()
watchForNews()
openViews(shown)
let tried = false, watched = false
async function start() {
  if (location.hash === '#/phone' && onThisMac()) { root.textContent = ''; addEventListener('hashchange', () => location.reload(), { once: true }); return render(<Phone />, root) }
  if (!root.querySelector('.first-say')) root.innerHTML = FIRST // the page already has it, unless this is another try
  try {
    // The top of the page already asked for the first part, so this gets that same copy.
    const res = await fetch(document.querySelector('link[data-family]')?.getAttribute('href') ?? 'data/site.json', { mode: 'no-cors', credentials: 'include' }) // the same way the page listed it, or Safari loads it twice
    if (!res.ok) throw new Error(String(res.status))
    const site = (await res.json()) as Site
    if (site.format !== 1 || !Array.isArray(site.people)) throw new Error('format')
    if (site.hosted && !watched) { watched = true; watchTheVisit() }
    root.textContent = ''
    render(<App f={buildFamily(site)} />, root)
  } catch (e) {
    console.warn('The family did not open:', e)
    root.innerHTML = '<div class="boot" role="alert"><p>The site didn’t open.</p><button class="btn main" id="again">Try Again</button></div>'
    const again = document.getElementById('again')!; again.onclick = start
    if (tried) again.focus(); tried = true // whoever just pressed it is still on it
  }
}
start()

// Tells the Mac that a window is open. When the last one closes, the site stops, and so does the phone.
if (['localhost', '127.0.0.1'].includes(location.hostname) && import.meta.env.PROD) new EventSource('alive')
