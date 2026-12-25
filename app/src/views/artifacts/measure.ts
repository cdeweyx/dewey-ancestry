import { COLUMNS, SIDEWAYS } from './look.ts'

/** No title goes on past this. */
const WIDEST = 1600

/** How wide a few words are in the title's type, or in the small one under it. */
export interface Type { title(text: string): number; small(text: string): number; /** how tall one line of each is */ lines: [number, number] }

/** How many lines these take, turned wherever a word doesn't fit. A label stays in one piece when it can. */
export function linesAt(words: number[], space: number, w: number, label: number[] = []): number {
  let n = words.length ? 1 : 0, at = 0
  const add = (x: number) => { if (at && at + space + x > w) { n++; at = x } else at += (at ? space : 0) + x }
  words.forEach(add)
  if (!label.length) return n
  const all = label.reduce((a, b) => a + space + b)
  if (at && at + space + all <= w) return n
  return n + linesAt(label, space, w)
}
/** The way down from one print to the next in a column this wide, with the first one's title and the line under it between them. It's asked thousands of times, so where the lines turn is worked out once. */
export function wordsOf(title: string, under: string, label: string, type: Type): (w: number) => number {
  const [a, b] = type.lines, split = (s: string, by: (t: string) => number) => s.split(' ').filter(Boolean).map(by)
  const top = split(title, type.title), low = split(under, type.small), sure = split(label, type.small), one = type.title('a a') - 2 * type.title('a'), two = type.small('a a') - 2 * type.small('a')
  const at = (w: number) => COLUMNS.words - 21 - 20.25 + a * linesAt(top, one, w - 0.5) + b * linesAt(low, two, w - 0.5, sure)
  // Every width where a line turns, narrowest first, and how much room it takes from there on.
  const from: number[] = [], room: number[] = []
  for (let w = SIDEWAYS.narrow, least = at(WIDEST); ;) {
    const h = at(w); from.push(w); room.push(h); if (h === least) break
    let a = w, b = WIDEST; while (b - a > 0.5) { const m = (a + b) / 2; if (at(m) === h) a = m; else b = m }
    w = b
  }
  return (w) => { let i = from.length - 1; while (i > 0 && w < from[i]) i--; return room[i] }
}

/** The narrowest its words may be: a word is never broken in two. With `lines`, the title and the line under it take no more than that many each, unless that asks for more than `most`. */
export function leastOf(title: string, under: string, label: string, type: Type, lines?: [number, number], most = 0): number {
  const split = (s: string, by: (t: string) => number) => s.split(' ').filter(Boolean).map(by), top = split(title, type.title), low = split(under, type.small), sure = split(label, type.small)
  const word = Math.ceil(Math.max(0, ...top, ...low, ...sure)) + 1; if (!lines) return word
  const one = type.title('a a') - 2 * type.title('a'), two = type.small('a a') - 2 * type.small('a'), fits = (w: number) => linesAt(top, one, w - 1) <= lines[0] && linesAt(low, two, w - 1, sure) <= lines[1]
  let w = word; while (w < most && !fits(w)) w += 4
  return w
}

let seen: { key: string; type: Type } | null = null
/** The app's own type, measured on this screen. */
export function typeOf(title: Element, small: Element): Type & { ready: boolean } {
  const fonts = [title, small].map((e) => { const c = getComputedStyle(e); return { font: `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`, line: parseFloat(c.lineHeight) || parseFloat(c.fontSize) * 1.35 } })
  const ready = fonts.every((x) => document.fonts.check(x.font)), key = `${fonts.map((x) => `${x.font} ${x.line}`).join()} ${ready}`
  if (seen?.key !== key) {
    const pen = document.createElement('canvas').getContext('2d')!, by = (font: string) => { const had = new Map<string, number>(); return (t: string) => { let w = had.get(t); if (w === undefined) { pen.font = font; w = pen.measureText(t).width; had.set(t, w) } return w } }
    seen = { key, type: { title: by(fonts[0].font), small: by(fonts[1].font), lines: [fonts[0].line, fonts[1].line] } }
  }
  return { ...seen.type, ready }
}
