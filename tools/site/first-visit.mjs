// What a first visit loads before the Overview is live. The page lists all of it at the top, so it's asked for at once and not one
// thing after another, and the pack stops if it has grown past what a slow phone can fetch in a few seconds.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'

/** The same words as `small` in the app's settings.ts, so a phone never loads a computer's maps. */
export const PHONE = '(max-width: 760px), (max-height: 480px) and (pointer: coarse)'
const COMPUTER = '(min-width: 761px) and (min-height: 481px), (min-width: 761px) and (pointer: fine)'
/** A slow phone is 1.6 Mbps, so 200 KB is a second. These are the most a first visit may weigh, in KB as sent. */
export const LIMITS = { phone: 780, 'phone on its side': 860, computer: 6000 }

const AS = { '.js': 'script', '.woff2': 'font', '.webp': 'fetch', '.json': 'fetch', '.bin': 'fetch' }
/**
 * Lists the files at the top of the page. `sets` says who each group is for. A browser uses a listed file only when the page then asks for it
 * the same way. The one way both Chrome and Safari take is no `crossorigin` here and `fetch(…, { mode: 'no-cors', credentials: 'include' })`
 * there. Any other way it loads twice. `stills` are the pictures of the Overview that stand in for the map until it's here: each says which
 * screens it's for, and first.js lays it out from the same list.
 */
export function listFirst(html, { family, stills = [], flight, sets }) {
  const link = (href, as, media = '', more = '') => `<link rel="${as === 'script' ? 'modulepreload' : 'preload'}" href="${href}"${as === 'script' ? '' : ` as="${as}"`}${as === 'image' || as === 'fetch' ? '' : ' crossorigin'}${media ? ` media="${media}"` : ''}${more}>`
  const out = [link(family, 'fetch', '', ' data-family fetchpriority="high"')]
  for (const x of stills) out.push(link(x.src, 'image', x.media, ` data-still="${x.who}" fetchpriority="high"`))
  if (flight && sets) {
    const both = sets.phone.filter((f) => sets.computer.includes(f)), map = []
    for (const [who, media] of [['both', ''], ['phone', PHONE], ['computer', COMPUTER]]) for (const f of who === 'both' ? both : sets[who].filter((x) => !both.includes(x))) map.push(link(`${flight}/${f}`, AS[path.extname(f)] ?? 'fetch', media, ' fetchpriority="low"')) // the picture and the names come before the map
    // Nothing in a template loads. first.js takes the list out of it, unless the address goes straight to a page with no map.
    out.push(`<template data-map>${map.join('\n')}</template>`)
  }
  // first.js reads the stills and the map's list, so both come before it. The head is where a browser looks first.
  if (stills.length) out.push(`<script type="application/json" data-stills>${JSON.stringify(stills.map(({ who, ...x }) => x)).replaceAll('<', '\\u003c')}</script>`)
  const at = html.indexOf('<script type="module"')
  if (at < 0) throw new Error('The page has no script to put the list before')
  return html.slice(0, at) + out.join('\n') + '\n' + html.slice(at)
}

/** Marks the page of a hosted copy, which is how public/first.js knows, before anything else is here, that there's a sign-in to watch. */
export function behindDoor(html) { const out = html.replace(/<html\b/, '<html data-hosted'); if (out === html) throw new Error('The page has no place to say it’s hosted'); return out }

/** The name on its cloth, in the page itself, so it's there with the first frame. It's drawn, not set in type, so no font can change it. Any other name waits for the app. */
export function nameFirst(html, title) {
  if (title !== 'The Deweys') return html
  const cloth = readFileSync(new URL('../../app/src/art/the-deweys-case.svg', import.meta.url), 'utf8'), at = '<p class="first-say'
  if (!html.includes(at)) throw new Error('The page has no first moment to put the name in')
  return html.replace(at, () => `<div class="dw name" aria-hidden="true"><span class="dw-case">${cloth}</span></div>${at}`)
}

const squeezed = (f) => { const b = readFileSync(f); return /\.(html|js|css|json|svg|txt)$/.test(f) ? brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : b.length }
/** Everything the page's own head asks for on that kind of screen, with its size as sent. A phone on its side has a phone's map and a still of its own. */
export function weigh(dir, who) {
  const html = readFileSync(path.join(dir, 'index.html'), 'utf8'), phone = who !== 'computer', mine = { phone: 'phone', computer: 'computer' }[who] ?? 'side'
  const files = [['index.html', squeezed(path.join(dir, 'index.html'))]], gone = [], stills = []
  for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/g)) {
    const at = /(?:href|src)="(?:\.\/)?([^"]+)"/.exec(tag)?.[1], media = /media="([^"]+)"/.exec(tag)?.[1]
    if (!at || /rel="(apple-touch-)?icon"/.test(tag) /* the browser asks for its icons when it likes, and the door has the phone’s */) continue
    const f = path.join(dir, at), still = /data-still="(\w+)"/.exec(tag)?.[1]
    if (still) { if (still === mine) stills.push([at, existsSync(f) ? squeezed(f) : gone.push(at) && 0]); continue }
    if (media && (media === PHONE) !== phone) continue
    if (existsSync(f)) files.push([at, squeezed(f)]); else gone.push(at)
  }
  if (stills.length) files.push(stills.sort((a, b) => b[1] - a[1])[0]) // a screen loads one of them, so the biggest counts
  return { files: files.sort((a, b) => b[1] - a[1]), KB: Math.round(files.reduce((n, f) => n + f[1], 0) / 1024), gone }
}
/** The only typefaces the look uses. Any other one in a build is left over from an older look. */
const FONTS = ['goudy.woff2', 'hanken.woff2']
/** What's wrong with the first visit, in words. */
export function tooHeavy(dir, limits = LIMITS) {
  const at = path.join(dir, 'fonts'), extra = existsSync(at) ? readdirSync(at).filter((f) => /\.(woff2?|ttf|otf)$/.test(f) && !FONTS.includes(f)) : []
  return [...extra.map((f) => `A typeface the look doesn't use is in the build: ${f}`), ...Object.keys(limits).flatMap((who) => {
    const w = weigh(dir, who)
    return [...w.gone.map((f) => `The page asks for ${f} at the start, and it isn't there`), ...(w.KB > limits[who] ? [`A first visit on a ${who} is ${w.KB} KB, over the ${limits[who]} KB it may be. The biggest: ${w.files.slice(0, 5).map(([f, n]) => `${f} ${Math.round(n / 1024)}`).join(', ')}`] : [])]
  })]
}
