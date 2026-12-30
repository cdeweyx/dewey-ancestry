import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks'
import { Round } from '../../ui/bits.tsx'
import { useTextScale } from '../../ui/text-scale.ts'
import { picturesOf } from '../../data/chapters.ts'
import type { Person } from '../../data/types.ts'
import { lower, yearsOf } from '../../data/words.ts'
import type { ViewProps } from '../view.ts'
import { fanLayout } from './fan.ts'
import { buildKin } from './kin.ts'
import { pressBox } from './box.ts'
import { placeFor, treeLayout, type Room } from './layout.ts'
import { bringTo, cutRows, phoneLayout, type PhoneScene } from './phone.ts'
import { look } from './look.ts'
import type { Node, Scene } from './scene.ts'
import { Stage, type Hooks } from './stage.ts'
import './tree.css'

/** How far up from Conor the phone's page was left, by address. For this visit only. */
const left = new Map<string, number>()
/** Everybody arrives one after the other the first time, and never again. */
let arrived = false
/** Their years on a card, as their page has them: "1822 to 1896" or "Probably 1822 to 1896". Nothing at all when we don't know any. */
const Lived = ({ p }: { p: Person }) => { const years = yearsOf(p); return years ? <small>{years}</small> : null }
/** The drawing keeps its shape down to this size, and past it the whole thing gets smaller. */
const LEAST = { width: 980, height: 620 }

export default function Tree({ f, path, setPath, start, person, openPerson, inset, lit, small, still, heading }: ViewProps) {
  const text = Math.max(1, useTextScale())
  const kin = useMemo(() => buildKin(f), [f]), fan = path[0] === 'fan', asked = fan ? undefined : kin.slot(path[0]), here = asked && asked !== kin.you ? asked.key : null
  const host = useRef<HTMLDivElement>(null), row = useRef<HTMLElement>(null), head = useRef<HTMLElement>(null), stage = useRef<Stage | null>(null)
  const [size, setSize] = useState<{ w: number; h: number; row: number; clock: number; notch: number } | null>(null)
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set())
  /** Where the tree went to show whoever's page is open. Undefined when it hasn't gone anywhere: then the address says where it is. */
  const [lead, setLead] = useState<string | null | undefined>(undefined)
  const focus = lead === undefined ? here : lead, at = path.join('/')

  useLayoutEffect(() => {
    const el = host.current!, box = el.closest<HTMLElement>('.view-in')!, read = () => setSize({ w: box.clientWidth, h: box.clientHeight, row: row.current!.offsetHeight, clock: row.current!.offsetWidth, notch: head.current!.offsetLeft }), see = new ResizeObserver(read)
    read(); see.observe(box); see.observe(row.current!); return () => see.disconnect()
  }, [])

  /** Every drawing made for this size of screen. The big ones take a few pictures' worth of time, so whatever's one press away is worked out while nothing moves. */
  const draw = useMemo(() => {
    if (!size) return null
    const done = new Map<string, Scene>(), once = <S extends Scene>(key: string, make: () => S) => { let s = done.get(key) as S | undefined; if (!s) { done.set(key, (s = make())); if (done.size > 24) done.delete(done.keys().next().value!) } return s }
    const room: Room = small ? { width: size.w, height: size.h - size.row, top: 72 + size.clock, bottom: 112, side: 14 } : { width: Math.max(size.w, LEAST.width), height: Math.max(size.h, LEAST.height), top: 92, bottom: 96, side: 28 }
    return {
      // a phone on its side has the card beside the wheel, not under it
      fan: (beside = 0) => {
        if (small && size.w > size.h) return once('wheel', () => fanLayout(kin, { width: size.w - BESIDE, height: size.h - size.row, top: 8, bottom: 8, side: 8 }, true))
        // On a narrow tablet, fit the names to shorter rings before scaling
        // the drawing. Leave the large fan alone when there's room for it.
        const free = Math.max(0, size.w - beside) * room.width / Math.max(1, size.w)
        const side = Math.max(room.side, room.width / 2 - Math.max(look.hole * 2, free - look.clearOfPage - look.fromLeft))
        return once(`fan ${side}`, () => fanLayout(kin, { ...room, side }, small))
      },
      phone: (focus: string | null, width = size.w) => once(`phone ${focus} ${width}`, () => phoneLayout(kin, { width, text, top: 84 + size.clock, bottom: size.w > size.h ? 20 : 4 }, focus)),
      tree: (focus: string | null, picked: string | null = null, opened: ReadonlySet<string> = new Set()) => { const who = picked && kin.hangs(picked)?.chain.length ? picked : null; return once(`tree ${focus} ${who} ${[...opened]}`, () => treeLayout(kin, room, { focus, picked: who, opened })) },
    }
  }, [kin, size, small, text])
  /** On a phone turned sideways the page stands beside the tree, which takes the room that's left. */
  const free = small && !fan && person && size && size.w > size.h && inset.right ? size.w - inset.right - size.notch - 8 : undefined
  const beside = fan && !small && person ? inset.right : 0
  const scene = useMemo<Scene | null>(() => (!draw ? null : fan ? draw.fan(beside) : small ? draw.phone(focus, free && Math.max(free, NARROWEST)) : draw.tree(focus, person, opened)), [draw, fan, small, focus, small || fan ? null : person, opened, free, beside])
  useEffect(() => {
    if (!draw || !scene) return
    const next = [...(fan ? [() => small ? draw.phone(focus) : draw.tree(focus)] : [draw.fan]), ...(small || fan ? [] : [...(focus ? [() => draw.tree(null)] : []), ...scene.over.map((o) => () => draw.tree(o.root))])]
    let wait = 0; const one = () => { next.shift()?.(); if (next.length) wait = window.setTimeout(one, 60) }
    wait = window.setTimeout(one, 900); return () => clearTimeout(wait)
  }, [draw, scene])

  // ---- somebody's page opens: go to them, unless they're already here. It closes: a computer goes back to where it was. A phone keeps their line, and stays with them
  const was = useRef<{ person: string | null; at: string } | null>(null), now = useRef(scene), sent = useRef<string | null>(null)
  if (draw && (!was.current || was.current.person !== person || was.current.at !== at)) {
    const moved = !was.current || was.current.at !== at; was.current = { person, at }
    // A press on some branches goes where it says. A link, a reload or Back may come with somebody's page, and then the tree starts out where they can be seen.
    const goes = moved && sent.current === at; if (moved) sent.current = null
    const from = moved && !fan ? (small ? draw.phone(here) : draw.tree(here)) : now.current
    const up = () => { const slot = kin.slot(person); return slot && !(from as PhoneScene | null)?.walk?.some((q) => q.person === slot.person) ? slot.key : moved ? undefined : lead }
    const next = goes || (moved && (fan || !person)) ? undefined : fan ? lead : small ? (person ? up() : lead) : !person ? undefined : (!moved && upTo.current) || (() => { const to = placeFor(kin, from, person); return to === here ? undefined : to })()
    if (next !== lead) setLead(next)
  }
  now.current = scene
  const began = useRef(start); if (began.current !== start) { began.current = start; if (opened.size) setOpened(new Set()); if (lead !== undefined) setLead(undefined) }

  // ---- presses
  const [card, setCard] = useState<Person | null>(null)
  const opener = useRef<string | null>(null)
  const hooks = useRef<Hooks>(null!), walk = (to: string[]) => { setLead(undefined); if (to.join('/') !== at) sent.current = to.join('/'); setPath(to) }
  hooks.current = {
    press(n) {
      if (n.kind === 'more' && n.key.startsWith('kids:')) return openPerson(n.out!) // their page has all of them
      if (n.kind === 'more') return setOpened(new Set([...opened, n.key === 'more:down' ? 'down' : n.key.slice(5)]))
      if (n.label?.at === 'right') return walk(n.slot === kin.you ? [] : [n.id!])
      if (!n.id || n.id === person) return
      if (small && !fan && !person) opener.current = n.key
      upTo.current = !small && !fan && n.slot && scene!.over.some((o) => o.root === n.key) ? n.slot.key : undefined
      openPerson(n.id); queueMicrotask(() => setTimeout(() => { upTo.current = undefined }, 300))
    },
    over(o) { walk([o.id]) },
    say(n) { const p = n.id ? f.get(n.id) : null; return !p ? n.label!.lines.join(' ') : n.label?.link ? n.label.lines[0] : [kin.name(p), kin.word(p), lower(yearsOf(p))].filter(Boolean).join(', ') },
    sayOver: (o) => `Everybody before ${kin.name(f.get(o.id)!)}`,
    empty() {},
    point(n) { setCard(n?.slot ? n.slot.person : null) },
    face(n) { const p = f.get(n.id!); return (p && picturesOf(p).find((x) => x.face)?.face) || null },
  }

  // ---- the drawing
  useLayoutEffect(() => {
    const h = hooks, s = new Stage(host.current!, { press: (n) => h.current.press(n), over: (o) => h.current.over(o), say: (n) => h.current.say(n), sayOver: (o) => h.current.sayOver(o), empty: () => h.current.empty(), point: (n) => h.current.point(n), face: (n) => h.current.face(n) })
    stage.current = s; if (import.meta.env.DEV || location.search.includes('views')) (window as unknown as { treeStage: Stage }).treeStage = s
    return () => { s.destroy(); stage.current = null }
  }, [])
  const tip = useRef<HTMLDivElement>(null), drawn = useRef<{ w: number; h: number; small: boolean } | null>(null), slides = small && fan
  useLayoutEffect(() => {
    const s = stage.current; if (!s || !scene || !size) return
    const d = drawn.current, cut = !!d && (d.w !== size.w || d.h !== size.h || d.small !== small); drawn.current = { w: size.w, h: size.h, small }
    s.still = still; if (!d && arrived) s.quick = true; arrived = true
    s.tip = tip.current; s.ends = { top: head.current!.offsetHeight, foot: head.current!.offsetWidth }
    // On the smallest phones the tree is a little wider than what's left, so it stands where the open person is in the middle
    const n = free && scene.nodes.find((q) => q.id === person && q.label), over = free ? Math.max(0, scene.width - free) : 0, x = free ? size.notch + (n ? Math.min(0, Math.max(-over, free / 2 - n.x)) : 0) : 0
    const picked = person ?? (fan ? card?.id : null) ?? null
    s.show(scene, { x: fan ? size.notch : x, text: !small && !fan ? text : 1, picked, page: !!person, inset: person || lit ? inset : NOTHING, lit, cut, scrolls: small && !fan, dot: fan ? kin.slot(slides ? picked : card?.id ?? person)?.key ?? null : null, slide: slides ? (n: Node | null) => setCard(n?.slot && n.slot !== kin.you ? n.slot.person : null) : null })
  }, [scene, person, inset, lit, still, card, free])
  useEffect(() => { if (start) stage.current?.back() }, [start])
  useEffect(() => { if (!fan) setCard(null) }, [fan])
  // a page that opens or closes comes before whoever the pointer was left over
  useLayoutEffect(() => { if (!small) { setCard(null); stage.current?.forget() } }, [person])

  // ---- the phone's page opens at its foot, on Conor, and comes back to where it was
  const phone = small && !fan ? (scene as PhoneScene | null) : null, [away, setAway] = useState(false), gliding = useRef(0)
  const box = () => host.current?.closest<HTMLElement>('.view-in') ?? null, floor = (b: HTMLElement) => b.scrollHeight - b.clientHeight
  const glide = (to: number) => {
    const b = box()!, from = b.scrollTop, t0 = performance.now(); cancelAnimationFrame(gliding.current); b.style.scrollSnapType = 'none'
    const go = (t: number) => { const k = still ? 1 : Math.min(1, (t - t0) / 600), e = 1 - (1 - k) ** 4; b.scrollTop = from + (to - from) * e; if (k < 1) gliding.current = requestAnimationFrame(go); else b.style.scrollSnapType = '' }
    gliding.current = requestAnimationFrame(go)
  }
  const ready = !!phone, sideways = ready && !!size && size.w > size.h
  // Sideways the name and the choice are beside the tree, not over it, so it only fades at the very top. With a page open it stands under the name, and fades there.
  useLayoutEffect(() => {
    const v = host.current!.closest<HTMLElement>('.view'); if (!sideways || free || !v) return
    v.style.setProperty('--head-gone', '8px'); v.style.setProperty('--head-clear', '48px'); return () => { v.style.removeProperty('--head-gone'); v.style.removeProperty('--head-clear') }
  }, [sideways, !!free])
  // Whoever the fade at the top would cut on the first screen waits, and comes in as the page starts to move
  const waits = useRef<{ s: Scene; h: number; gone: number; who: ReadonlySet<string> } | null>(null)
  const arrive = () => {
    const b = box(), s = now.current as PhoneScene | null, st = stage.current; if (!b || !st) return
    if (!s?.walk) { waits.current = null; return st.wait(NOBODY, 1) }
    const gone = head.current!.offsetHeight, h = b.clientHeight, w = waits.current; if (w?.s !== s || w.h !== h || w.gone !== gone) waits.current = { s, h, gone, who: cutRows(s, floor(b) + gone + look.waits.clear) }
    const who = waits.current!.who, id = was.current?.person, met = !!id && s.nodes.some((n) => n.id === id && who.has(n.key)) // nobody waits whose own page is open
    st.wait(met ? NOBODY : who, met ? 1 : Math.min(1, Math.max(0, (floor(b) - b.scrollTop) / look.waits.over)))
  }
  useLayoutEffect(() => {
    const b = box(); if (!ready || !b) return
    const s = now.current as PhoneScene, who = focus ? s.nodes.find((n) => n.key === focus) : null
    b.scrollTop = lead === undefined && left.has(at) ? floor(b) - left.get(at)! : who ? who.y - b.clientHeight * 0.55 : floor(b)
    const on = () => { arrive(); left.set(at, floor(b) - b.scrollTop); const y = (now.current as PhoneScene | null)?.you ?? 0; setAway(y - b.scrollTop > b.clientHeight - 40) }, stop = () => { cancelAnimationFrame(gliding.current); b.style.scrollSnapType = '' }
    on(); b.addEventListener('scroll', on, { passive: true }); b.addEventListener('touchstart', stop, { passive: true }); b.addEventListener('wheel', stop, { passive: true })
    return () => { stop(); b.removeEventListener('scroll', on); b.removeEventListener('touchstart', stop); b.removeEventListener('wheel', stop) }
  }, [ready])
  // Center the enlarged drawing on entry. Opening a page mustn't reset a horizontal pan.
  useLayoutEffect(() => {
    const b = box()
    if (!b || !ready) return
    const target = phone?.nodes.find((n) => n.key === document.activeElement?.getAttribute('data-key'))
    b.scrollLeft = (target?.x ?? b.scrollWidth / 2) - b.clientWidth / 2
    // The view bar can take a second row on the next frame. Keep the focused name above it.
    if (target?.id) {
      const t = requestAnimationFrame(() => {
        const top = bring(target.id!)
        if (top !== null) b.scrollTop = top
      })
      return () => cancelAnimationFrame(t)
    }
  }, [ready, text])
  useLayoutEffect(arrive, [scene, size, !!free])
  // Whoever's page is open stands in the middle of the room it leaves, however they got there. The fade at the foot is 72px and the one at the top 40, so the clearest part is a little higher
  const settled = useRef(false)
  useLayoutEffect(() => {
    const b = box(), n = free && phone?.nodes.find((q) => q.id === person && q.label); if (!b || !n) { settled.current = ready; return }
    const { y0, y1 } = pressBox(n, 0), top = head.current!.offsetHeight, foot = b.clientHeight - head.current!.offsetWidth, to = Math.min(floor(b), Math.max(0, (y0 + y1 - top - foot) / 2 + 16))
    if (settled.current) glide(to); else b.scrollTop = to
    settled.current = true
  }, [scene, person, free])
  // Upright, the page lies over the tree. When it closes, whoever it was about is in sight. If they aren't, the tree goes to them as soon as the page covers it, so nobody sees it move.
  // A page that's too short to cover it, or closed before it does, is gone first, and then the tree glides there.
  const bring = (id: string) => { const b = box(); return b && phone && size ? bringTo(phone, id, { top: b.scrollTop, floor: floor(b), high: b.clientHeight, head: head.current!.offsetHeight, row: size.row, rest: sideways ? look.covers.restSideways : look.covers.rest + size.clock }) : null }
  useEffect(() => {
    if (!person || !phone || free) return
    let t = 0, tries = 15; const covered = () => { const page = host.current!.closest('.view')?.querySelector(':scope > .sheet:not(.leaving)'); return !!page && page.getBoundingClientRect().top <= head.current!.offsetHeight + 8 }
    const go = () => { if (!covered()) { if (tries--) t = window.setTimeout(go, 100); return } const to = bring(person); if (to !== null) { cancelAnimationFrame(gliding.current); box()!.scrollTop = to } }
    t = window.setTimeout(go, 100); return () => clearTimeout(t)
  }, [person, phone, !!free])
  const open = useRef({ person, at })
  useLayoutEffect(() => {
    const o = open.current; open.current = { person, at }; if (!o.person || person || o.at !== at) return
    const to = bring(o.person); if (to !== null) glide(to)
    // Changing branches can replace the original button. Prefer its new copy, then the
    // person the tree now shows. A link or a search has its own return path.
    const key = opener.current
    opener.current = null
    if (key && phone) {
      const target = phone.nodes.find((n) => n.key === key && n.label) ?? phone.nodes.find((n) => n.id === o.person && n.label)
      if (target) stage.current?.focus(target.key)
    }
  }, [person, at])
  useEffect(() => { const b = box(); if (start && ready && b) requestAnimationFrame(() => glide(floor(b))) }, [start])

  const conor = kin.you.person
  return (
    <>
      <h1 ref={heading} tabIndex={-1} class="tree-title">{fan ? 'Fan' : 'Tree'}</h1>
      <i ref={row} class="tree-room" aria-hidden="true" /><i ref={head} class="tree-head" aria-hidden="true" />
      <div ref={host} style={phone && text > 1 ? { width: `${phone.width}px` } : undefined} class={`dw tree-host${phone ? ' is-tall' : ''}${still ? ' is-still' : ''}${slides ? ' is-wheel' : ''}`} role="group" aria-label={fan ? 'Fan' : 'Tree'} />
      {phone && !free && <div class={`tree-rests${sideways ? ' is-sideways' : ''}`} aria-hidden="true">{phone.rests.map((y) => <i key={y} style={{ top: `${y}px` }} />)}<i class="is-foot" style={{ top: `${phone.height - 1}px` }} /></div>}
      {phone && <div class={`dw-wall tree-foot${away && !person ? ' is-on' : ''}`} aria-hidden="true" />}
      {phone && <button type="button" class={`dw dw-glass dw-back tree-back${away && !person ? ' is-on' : ''}`} inert={!away || !!person} onClick={() => { const b = box(); if (b) glide(floor(b)) }}>
        <Round p={conor} at="back" /><span>Back to {kin.name(conor)}</span>
      </button>}
      {fan && !small && card && card.id !== person && <div ref={tip} class="dw dw-glass is-read tree-tip" aria-hidden="true"><b>{kin.name(card)}</b><small>{kin.word(card)}</small><Lived p={card} /></div>}
      {slides && card && <button type="button" class={`dw dw-glass is-read dw-card tree-card${size && size.w > size.h ? ' is-beside' : ''}${person ? ' is-under' : ''}`} style={{ '--beside': `${BESIDE - 20}px` }} onClick={() => openPerson(card.id)}>
        <Round p={card} at="card" />
        <span class="tree-card-words"><b>{kin.name(card)}</b><small>{kin.word(card)}</small><Lived p={card} /></span>
      </button>}
    </>
  )
}
/** A page that's closing gives the room back at once, so the family comes back with it. */
const NOTHING = { right: 0, bottom: 0 }, NOBODY: ReadonlySet<string> = new Set()
/** As narrow as the phone's tree goes with nobody past its edge. */
const NARROWEST = 360
/** On a phone turned sideways, the room at the right for the card. */
const BESIDE = 300
/** Where a press is about to take the tree, in the moment before the page opens. */
const upTo: { current: string | null | undefined } = { current: undefined }
