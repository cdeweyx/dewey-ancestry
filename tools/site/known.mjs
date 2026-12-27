// A file goes into a build from a list of what it may hold. A field nobody has looked at stops the build, so it can't ride along unseen.
// In a list, `true` is any plain value, a check from here is one kind of value, more braces are its parts, and a sentence is why a field stays home.
const flat = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (Array.isArray(v) && v.every(flat))
const only = (what, ok) => { const all = (v) => v === null || ok(v) || (Array.isArray(v) && v.every(all)); return Object.assign(all, { what }) }
export const num = only('numbers', Number.isFinite), word = only('words', (v) => typeof v === 'string'), yes = only('true or false', (v) => typeof v === 'boolean')
/** Any number of the same thing, each under its own id. */
export class Each { constructor(of) { this.of = of } }
export const each = (of) => new Each(of)
/** Plain words, or the same with parts. */
export class Either { constructor(plain, parts) { this.plain = plain; this.parts = parts } }
export const either = (plain, parts) => new Either(plain, parts)

/** The same thing with only what the list lets through. What was wrong with it goes in `wrong`, and `file` is where the list is. */
export function onlyKnown(x, known, at, wrong, file) {
  const go = (v, k, at) => {
    if (typeof k === 'function') { if (k(v)) return v; wrong.push(`${at} should be ${k.what}, and it isn't`); return null }
    if (k === true) { if (flat(v)) return v; wrong.push(`${at} has parts the site doesn't know`); return null }
    if (Array.isArray(v)) return v.map((y, i) => go(y, k, `${at}[${i}]`))
    const plain = !v || typeof v !== 'object'
    if (k instanceof Either) return go(v, plain ? k.plain : k.parts, at)
    if (plain) { wrong.push(`${at} should have parts, and it's a plain value`); return null }
    const out = {}
    for (const [n, y] of Object.entries(v)) {
      if (k instanceof Each) { if (/^[a-z0-9][a-z0-9-]*$/.test(n)) out[n] = go(y, k.of, `${at}.${n}`); else wrong.push(`${at} has something under "${n}", and that isn't an id`) }
      else if (!Object.hasOwn(k, n)) wrong.push(`${at}.${n} is a field the site doesn't know. List it in ${file}, or say there why it stays home`)
      else if (typeof k[n] !== 'string') out[n] = go(y, k[n], `${at}.${n}`)
    }
    return out
  }
  return go(x, known, at)
}
