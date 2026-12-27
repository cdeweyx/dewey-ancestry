import type { Size } from './story.ts'

// The film as tools/site/film.mjs writes it: shots, one after another, and in each the lines that are said over it. One line is one stop.
export interface Pic { alt: string; w: number; h: number; sizes: Size[]; /** A picture of the map: where each line runs in it, and where the other pictures of the map look, in parts of it */ ways?: Record<string, [number, number][]>; eyes?: Record<string, [x: number, y: number, bigger: number]>; /** The same one in the site's own pictures, so pressing it opens it */ id?: string }
export type Box = [x: number, y: number, w: number, h: number]
export interface Say {
  /** The words, with names that open a page as [Name](id) */ t: string
  /** Large: a line that stands alone */ big?: true
  /** Whose side, where and when, from this line on. Without it the one before stays. */ side?: string; where?: string
  /** How long it stays, in screens of scrolling. One without it. */ long?: number
  unsure?: string
  /** What the picture does under this line. Each kind of shot reads its own. */
  cue?: string; look?: Box; /** the same for a phone */ near?: Box; mark?: Box[]; cam?: Cam; /** where the first flight of a shot starts from */ from?: Cam; draw?: string[]; bright?: string[]; /** the last names that stand out in this line, and the others wait */ lit?: string[]; /** how many of the names set in type are there by this line */ show?: number
}
/** Where the map is looked at from: west to east, today to long ago, and how far away */
export interface Cam { x: number; z: number; d: number; /** the same for a phone */ small?: Omit<Cam, 'small'> }
export interface Line { id: string; /** points on the map, from where to where */ way: [number, number][]; /** what the map says at either end of it */ ends?: [string, string]; /** Where it comes from, when that's beyond the edge of the map: said where the line comes in */ off?: string; /** When in its line of the story it's drawn, from and to, 0 to 1. So a road can be drawn a leg at a time, and rest at each place. */ over?: [number, number] }
export interface Shot { at: string; tone: 'dark' | 'light'; kind: 'window' | 'map' | 'photo' | 'paper' | 'type' | 'sea'; says: Say[]; pic?: string; caption?: string
  /** The last names over a photo, and who in it they lead to: a point in the photo, 0 to 1 */ tree?: { to: [number, number]; names: string[] }[]
  /** Under each last name, the places it came from, as far as the story has told them */ homes?: Record<string, string[]>
  /** How much of a photo's height is there at first, under its last names. In the shot's last line they go, and it opens to all of it. */ opens?: number
  /** Names or numbers set large, one under another */ items?: string[]
  /** What the button under a page says, when what it opens isn't a whole page */ press?: string
  /** A page that runs the width of the screen, over the words */ wide?: true
  /** The widest a small or borrowed picture may be shown */ cap?: number
  /** A photo nothing may be cut from, with its caption right under it */ whole?: true
  /** The map as a picture, for before the map is there: one for each line said, or one for all */ stills?: string[] }
export interface FilmStory { format: 3; title: string; pics: Record<string, Pic>; lines: Line[]; shots: Shot[] }

export interface Stop { shot: number; say: number; /** where it starts and how long it is, in screens */ from: number; long: number; side: string; where: string }
export const stopsOf = (f: Pick<FilmStory, 'shots'>): Stop[] => {
  let from = 0, side = '', where = ''; const all: Stop[] = []
  f.shots.forEach((s, shot) => s.says.forEach((x, say) => { side = x.side ?? side; where = x.where ?? where; const long = x.long ?? 1; all.push({ shot, say, from, long, side, where }); from += long }))
  return all
}
/** The address of a stop: its shot's own word, and which line of it. The first is the view's own. */
export const pathTo = (f: FilmStory, stops: Stop[], i: number) => { const s = stops[i]; return !i || !s ? [] : s.say ? [f.shots[s.shot].at, String(s.say + 1)] : [f.shots[s.shot].at] }
export const stopAt = ([at, n]: string[], f: FilmStory, stops: Stop[]) => { const k = f.shots.findIndex((s) => s.at === at); if (k < 0) return 0; const say = Math.min(f.shots[k].says.length, Math.max(1, Number(n) || 1)) - 1; return stops.findIndex((s) => s.shot === k && s.say === say) }

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 0 to 1 as x goes from a to b, slow at both ends */
export const ease = (x: number, a = 0, b = 1) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** Where in a stop everything is in place and its words can be read: here the keys stop. */
export const REST = .62
