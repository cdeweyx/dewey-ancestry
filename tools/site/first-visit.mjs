// What a first visit loads before Start here works. The page lists all of it at the top, so it's asked for at once and not one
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
 * there. Any other way it loads twice.
 */
export function listFirst(html, { family, still, flight, sets }) {
  const link = (href, as, media = '', more = '') => `<link rel="${as === 'script' ? 'modulepreload' : 'preload'}" href="${href}"${as === 'script' ? '' : ` as="${as}"`}${as === 'image' || as === 'fetch' ? '' : ' crossorigin'}${media ? ` media="${media}"` : ''}${more}>`
  const out = [link(family, 'fetch', '', ' data-family fetchpriority="high"')]
  if (still) out.push(link(still.tall, 'image', '(max-aspect-ratio: 1/1)', ' fetchpriority="high"'), link(still.wide, 'image', '(min-aspect-ratio: 1001/1000)', ' fetchpriority="high"'))
  if (flight && sets) {
    const both = sets.phone.filter((f) => sets.computer.includes(f)), map = []
    for (const [who, media] of [['both', ''], ['phone', PHONE], ['computer', COMPUTER]]) for (const f of who === 'both' ? both : sets[who].filter((x) => !both.includes(x))) map.push(link(`${flight}/${f}`, AS[path.extname(f)] ?? 'fetch', media, ' fetchpriority="low"')) // the picture and the names come before the map
    // Nothing in a template loads. first.js takes the list out of it, unless the address goes straight to a page with no map.
    out.push(`<template data-map>${map.join('\n')}</template>`)
  }
  const at = html.indexOf('<script type="module"')
  if (at < 0) throw new Error('The page has no script to put the list before')
  return html.slice(0, at) + out.join('\n') + '\n' + html.slice(at)
}

/** The name on its cloth, in the page itself, so it's there with the first color. It's drawn, not set in type, so no font can change it. Any other name waits for the app. */
export function nameFirst(html, title) {
  if (title !== 'The Deweys') return html
  const cloth = readFileSync(new URL('../../app/src/art/the-deweys-case.svg', import.meta.url), 'utf8'), at = '<p class="first-say"'
  if (!html.includes(at)) throw new Error('The page has no first moment to put the name in')
  return html.replace(at, () => `<div class="op-title" aria-hidden="true"><h1><span class="dw-case">${cloth}</span></h1><p class="dw-story">Everyone we’ve found so far.</p><div class="op-ways"><button class="op-start dw-glass" tabindex="-1">Start Here</button></div></div>${at}`)
}

const squeezed = (f) => { const b = readFileSync(f); return /\.(html|js|css|json|svg|txt)$/.test(f) ? brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length : b.length }
/** Everything the page's own head asks for on that kind of screen, with its size as sent. A phone on its side has a phone's map and the wide picture. */
export function weigh(dir, who) {
  const html = readFileSync(path.join(dir, 'index.html'), 'utf8'), phone = who !== 'computer', tall = who === 'phone'
  const files = [['index.html', squeezed(path.join(dir, 'index.html'))]], gone = []
  for (const [tag] of html.matchAll(/<(?:link|script)\b[^>]*>/g)) {
    const at = /(?:href|src)="(?:\.\/)?([^"]+)"/.exec(tag)?.[1], media = /media="([^"]+)"/.exec(tag)?.[1]
    if (!at || (/rel="icon"/.test(tag))) continue
    if (media && (/aspect-ratio/.test(media) ? /max-aspect-ratio/.test(media) !== tall : (media === PHONE) !== phone)) continue
    const f = path.join(dir, at)
    if (existsSync(f)) files.push([at, squeezed(f)]); else gone.push(at)
  }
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
