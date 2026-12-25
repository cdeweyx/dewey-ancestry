// Signing out in one tab closes the others, and this comes before anything of the family shows, so a tab that's still loading hears it too.
// Only a hosted page has any of it: a copy without a password has no sign-in.
(() => {
  const root = document.documentElement, OUT = '/sign-out', SAY = 'dewey-out', LONGEST = 10_000
  let leaving = false
  /** Nothing of the family shows, or is read out, while this is on. */
  const cover = (on) => { root.classList.toggle('covered', on) }
  const shut = () => { if (leaving) return; leaving = true; cover(true); location.reload() }
  window.visit = { shut } // for the app, when a file answers that the visit is over
  if (!('hosted' in root.dataset)) return
  /** The door sets this beside the visit's own cookie, and with any page that comes without it. It goes when the visit does. It opens nothing: it's how
   * a tab can tell at once, with nothing to wait for and no connection, that the visit is over. */
  const visiting = () => /(?:^|;\s*)__Host-here=/.test(document.cookie)
  let knew = visiting(), sure = knew, clear = false, until = 0, say = null
  // One that turns up later counts from then on.
  const look = () => { if (visiting()) knew = true; else if (knew) shut() }
  /** Only a clear answer says how the visit is. Anything but a yes or a no, a lost connection too, says nothing. This is before door.ts, so it hears its own no. */
  const ask = () => fetch('visit', { method: 'HEAD', cache: 'no-store' }).then((r) => {
    if (r.status === 401) return shut()
    clear = r.status === 204
    if (clear && !sure) open()
  }, () => { clear = false })
  const open = () => { sure = true; until = 0; say?.remove(); say = null; if (!leaving) cover(false) }
  // Nothing says the visit goes on, so the page stays covered. This is beside the body, which is what the cover hides, and needs nothing from the app.
  const stuck = () => {
    until = 0; if (say) return
    say = document.createElement('div'); say.className = 'boot'; say.setAttribute('role', 'alert'); say.innerHTML = '<p>The site didn’t open.</p><button class="btn main">Try Again</button>'
    root.append(say); const b = say.querySelector('button'); b.onclick = () => { sure = false; hold() }; b.focus()
  }
  const wait = () => { look(); if (leaving || !until) return; if (Date.now() > until) return visiting() || clear ? open() : stuck(); ask(); setTimeout(wait, 250) }
  const hold = () => { const waiting = until > 0; if (!waiting) clear = false; until = Date.now() + LONGEST; cover(true); if (!waiting) wait() }
  // Another tab has just asked to sign out. The answer can take a moment, so cover the page now, and open it again only if the visit never ended.
  const told = () => { sure = true; hold() }

  // Everything that can say the visit is over is heard from here on, before the still is placed.
  const others = 'BroadcastChannel' in window ? new BroadcastChannel(SAY) : null
  if (others) others.onmessage = told
  addEventListener('storage', (e) => { if (e.key === SAY && e.newValue) told() })
  window.cookieStore?.addEventListener('change', look)
  // It's gone already: either somebody signed out while this page was on its way, or the door is from before it. Only the door knows, so ask before
  // anything shows. A missing one never reloads the page by itself, or a visit from an older door would go round and round.
  if (!sure) hold()
  // A message sent just before this page listened is lost, so it looks for itself while the door could still be answering that sign-out.
  let looks = LONGEST / 250; const soon = () => { look(); if (!leaving && looks-- > 0) setTimeout(soon, 250) }
  soon()
  // A tab also looks again whenever somebody comes back to it.
  const again = () => { if (document.visibilityState !== 'visible') return; look(); if (!leaving) ask() }
  document.addEventListener('visibilitychange', again)
  addEventListener('pageshow', (e) => { if (e.persisted) again() })
  const press = (e) => {
    if (!(e.target instanceof Element) || !e.target.closest(`a[href="${OUT}"]`) || e.button > 1) return
    others?.postMessage(1)
    try { localStorage.setItem(SAY, String(Date.now())); localStorage.removeItem(SAY) } catch { /* private window */ }
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) told() // it opens in a new tab, so this one is one of the others
    else looks = 0 // this one is on its way out already
  }
  addEventListener('click', press); addEventListener('auxclick', press)
})();
// The first moment, before the app and the map are here: a still of the Overview with its faces and names, laid where the map will have it
// on this screen, and the site's name in its corner. Somebody pressed in it opens right away. The map then takes over, and nothing moves.
(() => {
  const box = document.querySelector('.first'), to = location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]
  const all = JSON.parse(document.querySelector('script[data-stills]')?.textContent || '[]')
  // The map's files are asked for all at once when the still is in, since they'd share a slow line with it. A link straight to the Tree doesn't need them.
  const map = document.querySelector('template[data-map]'), onMap = !to || to === 'person' || to === 'home'

  // Three by three sums, row after row. A still is flat ground, so where the map sees it from is one of these.
  const by = (a, b) => [0, 3, 6].flatMap((r) => [0, 1, 2].map((c) => a[r] * b[c] + a[r + 1] * b[c + 3] + a[r + 2] * b[c + 6]))
  const back = ([a, b, c, d, e, f, g, h, i]) => [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d]
  const even = (m) => m.map((x) => x / m[8]), SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  /** From the still to this screen, both counted from 0 to 1. The sizes it was measured at are exact, and one in between leans on the closest ones. */
  const fit = (s, W, H) => {
    let sum = 0; const out = Array(9).fill(0)
    for (const [w, h, ...m] of s.at) { const far = Math.log(W / w) ** 2 + Math.log(H / h) ** 2; if (far < 1e-9) return m; const k = 1 / far ** 2; sum += k; m.forEach((x, i) => { out[i] += x * k }) }
    return sum ? out.map((x) => x / sum) : SAME
  }
  const img = document.createElement('img'); img.alt = ''
  let still = null, now = SAME, held = false
  const lost = new Set() // the ones that didn't come, or can't be drawn
  const mine = () => all.find((x) => matchMedia(x.media).matches && !lost.has(x))
  /** `tall` is for a phone's still, which has more ground below the window: 1 is the window's own height. The page shows it behind Safari's bar, and nowhere else. */
  const lay = (m) => { now = m; const W = innerWidth, H = innerHeight, high = `${H * (still.tall ?? 1)}px`; img.style.height = high; box.style.backgroundSize = `100% ${high}`; const [a, b, c, d, e, f, g, h, i] = m; img.style.transform = `matrix3d(${[a, d * H / W, 0, g / W, b * W / H, e, 0, h / H, 0, 0, 1, 0, c * W, f * H, 0, i].join()})` }
  const place = () => {
    if (held || !box || box.hidden) return
    const s = mine()
    if (!s) { if (still) { still = null; img.remove(); box.style.backgroundImage = '' } return } // nobody can be pressed in a picture that isn't there
    if (s !== still) { still = s; img.src = s.src; box.style.backgroundImage = `url("${s.src}")`; if (!img.isConnected) box.prepend(img) }
    lay(fit(s, innerWidth, innerHeight))
  }
  /** The live map's own view of the ground: where it puts any spot, from 0 to 1. */
  const seen = (proj) => {
    const X = -9, Z = 9, at = (x, z) => { const [a, b, c] = proj(x, 0.2, z); return [a / innerWidth * c, b / innerHeight * c, c] }, o = at(X, Z), x = at(X + 1, Z), z = at(X, Z + 1)
    return [0, 1, 2].flatMap((k) => { const dx = x[k] - o[k], dz = z[k] - o[k]; return [dx, dz, o[k] - dx * X - dz * Z] })
  }
  const off = (a, b) => Math.max(...[[.2, .3], [.8, .3], [.2, .8], [.8, .8]].map(([x, y]) => { const p = (m) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w * innerWidth, (m[3] * x + m[4] * y + m[5]) / w * innerHeight] }, [q, r] = [p(a), p(b)]; return Math.hypot(q[0] - r[0], q[1] - r[1]) }))

  window.still = {
    /** For taking the stills, which measures the map with the very same sums. */
    sums: { seen, by, back, even },
    /** Whether there's one to show on this screen. One that didn't come, or can't be drawn, is none. */
    has: () => !!box && !!mine(),
    /** Says true once the still can be seen, and false with none, with one that can't be drawn, or after 8 seconds, so a lost picture can't hold up the map. */
    shown: Promise.resolve(false),
    show() { if (!box || !box.hidden) return; held = false; box.hidden = false; place() },
    hide() { if (box) box.hidden = true },
    /** Lines the still up with the live map under it, to the pixel. A screen it was measured at needs nothing. Any other glides the last bit, or steps with motion off. Gives how far off it was. */
    meet(proj, calm) {
      if (!still || box.hidden || !proj) return Promise.resolve(0)
      const to = even(by(seen(proj), back(still.ground))), from = now, far = off(from, to)
      if (!Number.isFinite(far)) return Promise.resolve(0)
      held = true
      if (calm || far < 1) { lay(to); return Promise.resolve(far) }
      return new Promise((done) => { const t0 = performance.now(), go = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / 200)), e = k * k * (3 - 2 * k); lay(from.map((x, i) => x + (to[i] - x) * e)); if (k < 1) requestAnimationFrame(go); else done(far) }; requestAnimationFrame(go) })
    },
  }
  // Who's under a press: faces and names are boxes on the still, so the spot goes back through the same sums. A finger gets a little room around them.
  const under = (e) => {
    if (!still) return null
    const m = back(now), x = e.clientX / innerWidth, y = e.clientY / innerHeight, w = m[6] * x + m[7] * y + m[8], u = (m[0] * x + m[1] * y + m[2]) / w, v = (m[3] * x + m[4] * y + m[5]) / w, dx = 6 / innerWidth, dy = 6 / innerHeight
    return (still.people ?? []).filter(([, l, t, r, b]) => u > l - dx && u < r + dx && v > t - dy && v < b + dy).sort((p, q) => { const far = ([, l, t, r, b]) => Math.hypot((l + r) / 2 - u, (t + b) / 2 - v); return far(p) - far(q) })[0]?.[0] ?? null
  }
  if (to === 'list' || to === 'home') document.querySelector('#root > .name')?.remove() // the only two places without the name in the corner
  const askForMap = () => { if (map && onMap) document.head.append(map.content) }
  if (!box) return askForMap()
  if (!onMap) box.hidden = true
  let from = null
  box.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY] })
  box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') box.style.cursor = under(e) ? 'pointer' : '' })
  box.addEventListener('click', (e) => { const id = from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8 ? null : under(e); if (id) location.hash = `#/person/${encodeURIComponent(id)}` }) // a drag isn't a press
  addEventListener('resize', () => { held = false; place() })
  place()
  // Turning the screen can change which one it is while the first is still coming, so that's not a picture that failed.
  const drawn = () => { const s = still; return s ? img.decode().then(() => s === still || drawn(), () => { if (s === still) { lost.add(s); place() } return drawn() }) : false }
  if (still) window.still.shown = new Promise((done) => { setTimeout(done, 8000, false); drawn().then(done) })
  window.still.shown.then(askForMap)
})();
// If the app never comes, there's something to press. It asks whether its file can still be had, so a slow line that's still loading is left alone.
(() => {
  const root = document.documentElement, app = document.querySelector('script[type=module][src]'), here = () => 'app' in root.dataset
  document.querySelector('.first-out')?.remove() // the page's own way on, for when not even this file comes
  let asked = 0, told = false
  const tell = () => {
    if (here() || told) return
    told = true; document.getElementById('root').innerHTML = '<div class="boot" role="alert"><p>The site didn’t open.</p><button class="btn main">Try Again</button></div>'
    document.querySelector('.boot button').onclick = () => fetch(location.pathname, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) }).then(() => location.reload(), () => {}) // with no connection it stays here, not on the browser's own error
  }
  const ask = async () => {
    if (here() || told) return
    const r = await fetch(app.src, { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(8000) }).catch(() => null)
    if (r?.status === 401 && !here()) return location.reload() // the visit is over, and the page is now the password's
    if ((r && !r.ok) || (!r && asked) || asked > 8) return tell()
    asked++; setTimeout(ask, 8000)
  }
  if (!app) return
  addEventListener('error', (e) => { if (e.target === app || (e.target === window && !here())) tell() }, true)
  setTimeout(ask, 3000)
})()
