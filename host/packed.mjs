// Pictures tucked inside a page, script or data file. check-pages.mjs stops a copy that has one, since nothing else would see what's in it.
import { createHash } from 'node:crypto'

/** The one picture allowed there: the green cloth behind the site's name, made from our own drawing by tools/site/cloth.mjs. It's the SHA-256 of the packed text itself, so one character more or different and it's refused. */
const CLOTH = 'ed06e0f414a8b9e8e7246e64356aaab1340fc337e6e3e019e8ec6bdba0523b2b', NAMED = /^(index\.html|assets\/index-[\w-]+\.js)$/

/** What's wrong with one file, in words. `rel` is its path inside the built site. */
export const packed = (rel, text) => [...text.matchAll(/data:(image\/(?!svg)[a-z]+|application\/pdf);base64,([A-Za-z0-9+/=]{4000,})/g)]
  .filter((m) => !(NAMED.test(rel) && m[1] === 'image/webp' && createHash('sha256').update(m[2]).digest('hex') === CLOTH))
  .map((m) => `${rel} has a picture inside it (${m[1]}, ${Math.round(m[2].length * 0.75 / 1024)} KB)`)
