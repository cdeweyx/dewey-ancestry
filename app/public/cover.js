// Coming in from the password page, its book stays shut until the still of the Overview is here, and then opens onto it (styles/cover.css).
// Nothing waits for the book. If it can't be gone within a second and a half of pressing Open, or this is Back, a reload or a page with no
// still, the site simply loads. It's in the head so that it's here before the first frame, which is the only moment a browser lets it start.
(() => {
  const root = document.documentElement, LATEST = 800 // ms since the press, which is when the page's clock starts. The cover takes 600
  if (!('onpagereveal' in window) || performance.getEntriesByType('navigation')[0]?.type !== 'navigate' || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return
  // Asked for here and not in the styles, so it's only ever for this one way in. Whatever comes after, the page has nothing to play.
  const ask = document.head.appendChild(document.createElement('style')); ask.textContent = '@view-transition { navigation: auto }'
  /** first.js is in the page's body, so it can come a moment after the first frame. */
  const still = async () => { while (!window.still) await new Promise(requestAnimationFrame); await window.still.shown; if (!window.still.has() || document.querySelector('.first')?.hidden || root.classList.contains('covered')) throw new Error('no still') }
  let way = null
  addEventListener('pagereveal', (e) => {
    way = e.viewTransition
    if (!way) return
    let over = false; const drop = () => { if (!over) { over = true; way.skipTransition() } }, late = setTimeout(drop, LATEST - performance.now())
    root.classList.add('from-door')
    way.finished.finally(() => { over = true; clearTimeout(late); ask.remove(); root.classList.remove('from-door', 'is-open') })
    Promise.all([way.ready, still()]).then(() => { if (!over) { clearTimeout(late); root.classList.add('is-open') } }, drop)
  }, { once: true })
  requestAnimationFrame(() => { if (!way) ask.remove() }) // the first frame is here, and nobody came from the door
})()
