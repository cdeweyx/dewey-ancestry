// What one test browser holds in memory, graphics included, without counting anybody else's browser on this Mac.
import { execFileSync } from 'node:child_process'

const sh = (c, a) => execFileSync(c, a, { encoding: 'utf8', maxBuffer: 1e8 })
const list = () => sh('ps', ['-axo', 'pid=,ppid=,command=']).split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean).map((m) => ({ pid: +m[1], ppid: +m[2], cmd: m[3] })).filter((x) => x.cmd.includes('ms-playwright/'))
const size = (s) => { const m = /([\d.]+)([BKMG])/.exec(s); return m ? Number(m[1]) * { B: 1 / 1048576, K: 1 / 1024, M: 1, G: 1024 }[m[2]] : 0 }

/** Call before launching, then `add()` right after the launch and after each first page load: that's when a browser starts its helpers. */
export function watch() {
  let seen = new Set(list().map((x) => x.pid))
  const own = new Map()
  const add = () => {
    const now = list()
    const kids = new Set([process.pid]); for (let n = 0; n !== kids.size;) { n = kids.size; for (const x of now) if (kids.has(x.ppid)) kids.add(x.pid) }
    for (const x of now) if (kids.has(x.pid)) own.set(x.pid, x.cmd)
    const mine = [...own.keys()]
    // Safari's helpers aren't children of the browser, but they start in the same instant, so their numbers are next to each other.
    for (const x of now) if (!seen.has(x.pid) && x.ppid === 1 && mine.some((p) => x.pid > p && x.pid - p < 12)) own.set(x.pid, x.cmd)
  }
  return {
    add,
    /** Before opening a page: anything that starts from here until `opened` is a helper for it. */
    opening: () => { seen = new Set(list().map((x) => x.pid)) },
    opened: () => { for (const x of list()) if (!seen.has(x.pid) && x.ppid === 1 && /WebKit\.(WebContent|GPU|Networking)/.test(x.cmd)) own.set(x.pid, x.cmd); add() },
    memory: () => {
      const alive = list().filter((x) => own.has(x.pid)); if (!alive.length) return { all: 0, graphics: 0, page: 0 }
      const top = sh('top', ['-l', '1', '-stats', 'pid,mem', ...alive.flatMap((x) => ['-pid', String(x.pid)])])
      const by = new Map([...top.matchAll(/^\s*(\d+)\s+([\d.]+[BKMG])/gm)].map((m) => [+m[1], size(m[2])]))
      const sum = (re) => Math.round(alive.filter((x) => re.test(x.cmd)).reduce((n, x) => n + (by.get(x.pid) ?? 0), 0))
      return { all: sum(/./), graphics: sum(/WebKit\.GPU|gpu-process/), page: sum(/WebContent|type=renderer/), count: alive.length }
    },
  }
}
