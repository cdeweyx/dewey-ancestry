import { useDialog } from './dialog.ts'
import { useReadingPosition } from './position.ts'
import { artwork, faces } from './assets.ts'
import { Rows } from '../app/src/ui/person.tsx'
import { render } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { go, keepTrail, openViews, useRoute, type Route } from '../app/src/route.ts'
import { Nav } from '../app/src/views/switcher.tsx'
import { Icon } from '../app/src/ui/icons.tsx'
import { Picture, Round, initials } from '../app/src/ui/bits.tsx'
import { search } from '../app/src/data/search.ts'
import type { Picture as Drawing } from '../app/src/data/types.ts'
import { family, kin, index, atlas, branchFor } from './people.ts'
import { scenes, events, story, type Art } from './letter.ts'
import { places, type Place } from './places.ts'
import { Geography } from './map.tsx'
import { Diagram } from './tree.tsx'
import { shown } from './views.ts'
import '../app/src/styles/system.css'
import './winter.css'


const arts = Object.keys(scenes) as Art[]
const towns = Object.keys(places) as Place[]
const person = (id: string) => family.get(id)!
const profile = (id: string) => '#/person/' + id
const page = (i: number) => '#/summary/' + (i + 1)
const gallery = (art: Art) => '#/artifacts/' + art
const town = (place: Place) => '#/places/' + place
const part = (id: string) => '#/tree/' + id
const moment = (i: number) => '#/timeline/' + (i + 1)
const label = (id: string) => person(id).name.short

function Plate({ art }: { art: Art }) {
  const scene = scenes[art]
  const pic: Drawing = {
    id: art, kind: 'Drawing', title: scene.title, caption: scene.caption, people: scene.people,
    alt: scene.caption, source: 'Original illustration', why: '', reads: '', about: false, year: null,
    width: 1254, height: 1254, sizes: [{ src: artwork[art], w: 1254 }],
    zoom: null, face: null, calm: true, url: null,
  }
  return <Picture pic={pic} alt={scene.caption} width="100vw" />
}

function Face({ id }: { id: string }) {
  const p = person(id)
  return p.pictures.length ? <Round p={p} at="page" /> :
    <span class="dw-round" aria-hidden="true"><span class="dw-initials">{initials(p)}</span></span>
}

function People({ ids }: { ids: string[] }) {
  return <div class="people">{ids.map(id => <a key={id} href={profile(id)}>
    <Face id={id} /><span>{label(id)}</span>
  </a>)}</div>
}

function About() {
  const { ref, trigger, open, dismiss } = useDialog('about')
  return <>
    <button class="about" ref={trigger} onClick={open}>About</button>
    <dialog ref={ref} aria-labelledby="about-title">
      <div class="about-text">
        <button class="dismiss" aria-label="Close About" onClick={dismiss}><Icon name="close" /></button>
        <h2 id="about-title">A Letter from Winterfell</h2>
        <p>This unofficial Game of Thrones demo follows the TV series through season eight. The tree shows selected relatives of Sansa Stark.</p>
        <p>The letter and embroidery story are imagined. Game of Thrones and its characters belong to their respective rights holders. No affiliation or endorsement.</p>
        <h2>Credits and licenses</h2>
        <p>Illustrations generated with OpenAI’s image generation tool for this unofficial demo.</p>
        <p>The MIT license covers the original viewer code only. The demo’s characters, names, story, data and artwork fall outside the project’s MIT, CC0 and CC BY grants.</p>
        <div class="licenses">
          <a class="dw-link" href="./LICENSE.txt">Viewer license</a>
          <a class="dw-link" href="./notices.txt">Software notices</a>
          <a class="dw-link" href="./fonts/OFL.txt">Font license</a>
        </div>
        <h2><a class="dw-link" href="https://github.com/cdeweyx/dewey-ancestry#readme" rel="noreferrer">Build your own tree</a></h2>
        <p>When you’re online, open the project README for instructions on building your own family viewer.</p>
      </div>
    </dialog>
  </>
}

function Find() {
  const [query, set] = useState('')
  const { ref: dialog, trigger, open, dismiss } = useDialog('search')
  const field = useRef<HTMLInputElement>(null)
  const results = query.trim() ? search(index, query).map(h => h.person) : family.shown
  const choose = (id: string) => {
    // Let the dialog finish restoring focus before the new heading takes it.
    addEventListener('popstate', () => {
      if (location.hash === profile(id)) document.querySelector<HTMLElement>('.profile h1')?.focus()
      else location.hash = profile(id)
    }, { once: true })
    dismiss()
  }
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !dialog.current!.open && !e.metaKey && !e.ctrlKey) { e.preventDefault(); open(e) }
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])
  return <>
    <button class="dw-find dw-glass" aria-label="Find someone" ref={trigger} onClick={open}><Icon name="find" /><span>Find someone</span></button>
    <dialog ref={dialog} aria-label="Find someone" onClose={() => set('')} onClick={e => { if (e.target === e.currentTarget) dismiss() }}>
      <div class="lookup">
        <div class="field"><Icon name="find" /><input ref={field} type="search" aria-label="Find someone" placeholder="Name, place or relation" value={query}
          onInput={e => { set(e.currentTarget.value); dialog.current!.querySelector('section')!.scrollTop = 0 }}
          onKeyDown={e => {
            if (e.key === 'Enter' && results.length) { e.preventDefault(); choose(results[0].id) }
            if (e.key === 'ArrowDown') { e.preventDefault(); dialog.current!.querySelector('a')?.focus() }
          }} />
          <button aria-label="Close search" onClick={dismiss}><Icon name="close" /></button></div>
        <section onKeyDown={e => {
          const a = e.target as HTMLElement
          if (e.key === 'ArrowDown') { e.preventDefault(); (a.nextElementSibling as HTMLElement)?.focus() }
          if (e.key === 'ArrowUp') { e.preventDefault(); ((a.previousElementSibling as HTMLElement) || field.current)?.focus() }
        }}>
          {!results.length && <p role="status">No match. Try a family name or a castle.</p>}
          {results.map(p => <a key={p.id} href={profile(p.id)} onClick={e => {
            if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
            e.preventDefault()
            choose(p.id)
          }}>
            <Face id={p.id} /><span>{p.name.short}<small>{p.relation}</small></span></a>)}
        </section>
      </div>
    </dialog>
  </>
}

// A few familiar faces across eras. The place link opens the full list.
const landmarks: Partial<Record<Place, string[]>> = {
  wall: ['jon'], winterfell: ['sansa', 'arya'], riverrun: ['catelyn'], capital: ['ned'], tower: ['lyanna'],
}

function Overview({ id }: { id?: string }) {
  const place = towns.find(k => k === id)
  const i = events.findIndex((_, i) => id === 'event-' + (i+1))
  const e = events[i]
  const selected = place ?? e?.place
  const jump = (n: number) => '#/home/event-' + (n+1)
  const eraLabel = (item: typeof e) => item.when + ' · ' + item.title
  function portraits(k: Place) {
    // Mentions alone don't put someone on the map. These are the witnesses
    // at the scene, not everyone in the story or everyone who ever visited.
    const ids = e ? (e.place === k ? e.present : []) : landmarks[k]
    if (!ids?.length) return null
    return <div class="witnesses">{ids.map(id =>
      <a key={id} href={profile(id)} aria-label={label(id) + ' at ' + places[k].name}>
        <span class="dw-round"><img alt="" src={faces[id]} /></span>
        <span>{label(id).split(' ')[0]}</span>
      </a>)}</div>
  }
  return <div class="above">
    <Geography portraits={portraits} selected={selected} link={k => '#/home/' + k} />
    <section class="note dw-glass" key={id ?? "all"}>
      <div class="eras">
        <a href={i < 0 ? jump(events.length-1) : i === 0 ? '#/' : jump(i-1)} aria-label="Earlier"><Icon name="back" /></a>
        <div class="era">
          <span aria-hidden="true">{e ? eraLabel(e) : 'All eras'}</span>
          <select aria-label="Time in the story" value={i < 0 ? '#/' : jump(i)} onChange={ev => {location.hash = ev.currentTarget.value}}>
            <option value="#/">All eras</option>
            {events.map((item,n) => <option key={n} value={jump(n)}>{eraLabel(item)}</option>)}
          </select>
          <Icon name="open" />
        </div>
        <a href={i === events.length-1 ? '#/' : jump(i+1)} aria-label="Later"><Icon name="next" /></a>
      </div>
      {selected ? <>
        <a class="dismiss" href="#/" aria-label="Close selection"><Icon name="close" /></a>
        <div class="rubric">{e?.when ?? places[selected].region}</div>
        <h1>{e?.title ?? places[selected].name}</h1>
        <p class="dw-story">{e?.text ?? places[selected].text}</p>
        <People ids={e?.people ?? atlas.byId.get(selected)!.stays.map(s => s.person.id)} />
        <div class="actions"><a href={town(selected)} class="dw-link">Explore {places[selected].name}</a>
          {e && <a href={moment(i)} class="dw-link">Timeline</a>}</div>
      </> : <>
        <a href="#/summary" class="letter"><Plate art="sansa" />
          <div><div class="rubric">House Stark</div><h1>A Letter from Winterfell</h1>
          <span>Read the story <Icon name="next" /></span></div>
        </a>
      </>}
    </section>
  </div>
}

function Cover() {
  return <div class="spread cover">
    <a class="painting" href={gallery('sansa')}><Plate art="sansa" /></a>
    <section>
      <div class="rubric">House Stark</div>
      <h1>A Letter from Winterfell</h1>
      <p class="dw-story">Sansa and Arya disagree about a sewing lesson. Their uncle has the proof.</p>
      <div class="actions"><a class="action" href={page(0)}>Begin <Icon name="next" /></a>
        <a class="dw-link" href="#/tree">Explore the tree</a></div>
      <People ids={['sansa', 'arya', 'catelyn', 'edmure']} />
    </section>
  </div>
}

function Story({ i }: { i: number }) {
  const s = story[i]
  return <div class="spread story">
    <a class="painting" href={gallery(s.art)}><Plate art={s.art} /></a>
    <section>
      <div class="rubric">Imagined story · {i + 1} of {story.length}</div>
      <h1>{s.title}</h1>
      <p class="dw-story">{s.text}</p>
      <div class="actions">
        {i > 0 && <a class="circle dw-glass" href={page(i - 1)} aria-label="Previous panel"><Icon name="back" /></a>}
        {i + 1 < story.length ? <a class="action" href={page(i + 1)}>Next <Icon name="next" /></a> :
          <a class="action" href="#/tree">Meet the family <Icon name="next" /></a>}
        <a class="dw-link" href={gallery(s.art)}>View illustration</a>
      </div>
      <People ids={scenes[s.art].people} />
    </section>
  </div>
}

function Gallery({ ids = arts }: { ids?: Art[] }) {
  return <div class="plates">{ids.map(id => <a key={id} href={gallery(id)}><Plate art={id} />{scenes[id].title}</a>)}</div>
}

function Artifact({ art }: { art: Art }) {
  const s = scenes[art], i = story.findIndex(x => x.art === art)
  const { ref: dialog, trigger, open, dismiss } = useDialog('illustration')
  return <div class="spread plate">
    <button class="painting" aria-label="Enlarge illustration" ref={trigger} onClick={open}><Plate art={art} /><span class="circle dw-glass"><Icon name="plus" /></span></button>
    <dialog class="enlarged" ref={dialog} aria-label={s.title} onClick={dismiss}>
      <Plate art={art} /><button class="circle dw-glass" aria-label="Close illustration"><Icon name="close" /></button>
    </dialog>
    <section>
      <a class="rubric" href="#/artifacts">All artifacts</a>
      <h1>{s.title}</h1>
      <small>Original illustration · {s.caption}</small>
      <p class="dw-story">{s.detail}</p>
      <div class="actions"><a class="dw-link" href={town(s.place)}>{places[s.place].name}</a>
        <a class="dw-link" href={page(i < 0 ? 2 : i)}>Imagined story <Icon name="next" /></a></div>
      <People ids={s.people} />
    </section>
  </div>
}

function Moments({ id, place }: { id?: string; place?: Place }) {
  return <div class="moments">{events.map((event, i) =>
    (!id || event.people.includes(id)) && (!place || event.place === place) &&
    <a key={i} href={moment(i)}><Face id={event.people[0]} /><small>{event.when}</small><span>{event.title}</span><Icon name="next" /></a>)}</div>
}

function IllustratedMoment({ i, eager }: { i: number; eager: boolean }) {
  const event = events[i]
  return <>
    <div class="illustration">{event.present.map(id => <a key={id} href={profile(id)}>
      <img loading={eager ? 'eager' : 'lazy'} src={faces[id]} alt="" />{label(id)}
    </a>)}</div>
    <p class="dw-story">{event.text}</p>
  </>
}

function Timeline({ i }: { i: number }) {
  const e = events[i]
  if (!e) return <div class="book timeline">
    <h1 class="sr">Timeline</h1>
    <ol>{events.map((event, n) => <li key={n}>
      <a class="chapter" href={moment(n)}>
        <div class="rubric">{event.when}</div>
        <h2>{event.title} <Icon name="next" /></h2>
      </a>
      <IllustratedMoment i={n} eager={n === 0} />
    </li>)}</ol>
  </div>
  const others = e.people.filter(id => !e.present.includes(id))
  return <div class="book narrow">
    <a href="#/timeline" class="rubric">Timeline · {e.when}</a>
    <h1>{e.title}</h1>
    <IllustratedMoment i={i} eager />
    {!!others.length && <People ids={others} />}
    <div class="actions"><a class="dw-link" href={town(e.place)}>{places[e.place].name}</a>
      <a class="dw-link" href={'#/home/event-' + (i+1)}>See on map</a></div>
    <div class="actions">{i > 0 && <a class="dw-link" href={moment(i - 1)}><Icon name="back" /> Previous</a>}
      {e.imagined ? <a class="action" href={page(0)}>Read the story</a> : <a class="action" href={moment(i + 1)}>Next event <Icon name="next" /></a>}</div>
  </div>
}

function Places({ selected }: { selected: Place }) {
  const p = places[selected]
  const related = arts.filter(a => scenes[a].place === selected)
  return <div class="book atlas">
    <Geography selected={selected} link={town} />
    <section>{(selected === 'riverrun' || selected === 'winterfell') && <a class="landscape" href={gallery(selected)}><Plate art={selected} /></a>}
      <div class="rubric">{p.region}</div><h1>{p.name}</h1><p class="dw-story">{p.text}</p>
      <People ids={atlas.byId.get(selected)!.stays.map(s => s.person.id)} />
      <Moments place={selected} />
      {related.length > 0 && <><h2>Imagined scenes</h2><Gallery ids={related} /></>}
    </section>
  </div>
}

function returnFromPerson() {
  if (history.state?.trail?.length) history.back()
  else go({ at: 'view', view: 'tree', path: [], person: null }, true)
}

function Profile({ id }: { id: string }) {
  const p = person(id)
  const relatives = (ids: string[], role: string) => ids.map(id => ({ person: person(id), name: label(id), role }))
  const kinship = [
    ...p.parents.flatMap(q => relatives([q.id!], q.role === 'father' ? 'Father' : 'Mother')),
    ...relatives(p.spouses, 'Spouse'),
    ...relatives(family.children(id).map(x => x.id), 'Child'),
    ...relatives(kin.siblings(p).map(x => x.id), 'Sibling'),
  ]
  if (id === 'brynden' || id === 'hoster') kinship.push(...relatives([id === 'brynden' ? 'hoster' : 'brynden'], 'Brother'))
  if (id === 'jon') kinship.push(...relatives(['ned'], 'Uncle who raised him'))
  if (id === 'ned') kinship.push(...relatives(['jon'], 'Nephew he raised'))
  const related = arts.filter(k => scenes[k].people.includes(id))
  return <div class="book profile">
    <button class="circle dw-glass return" aria-label="Back" onClick={returnFromPerson}><Icon name="back" /></button>
    <div class="portrait"><Face id={id} /><div><div class="rubric">{id === 'sansa' ? p.relation : 'Sansa’s family · ' + p.relation}</div>
      <h1>{p.name.full}</h1><a class="dw-link" href={part(branchFor(id))}>Open {label(branchFor(id)).split(' ')[0]}’s tree <Icon name="next" /></a></div></div>
    <p class="dw-story">{p.story!.text}</p>
    <div class="actions">{towns.filter(k => p.places.some(s => s.name === places[k].name)).map(k => <a key={k} href={town(k)} class="dw-link">{places[k].name}</a>)}</div>
    <h2>Close family</h2><Rows rows={kinship} onOpen={id => { location.hash = profile(id) }} />
    <h2>Timeline</h2><Moments id={id} />
    {!!related.length && <><h2>Imagined scenes</h2><Gallery ids={related} /></>}
  </div>
}

function Everyone() {
  return <div class="book directory">
    <h1>Everyone</h1>
    <p class="dw-story">Hoster and Brynden Tully are brothers. Their parents aren’t in this tree.</p>
    <People ids={['hoster', 'brynden']} />
    <h2>The rest of the family</h2>
    <People ids={family.shown.filter(p => !['brynden', 'hoster'].includes(p.id))
      .sort((a,b) => a.name.last.localeCompare(b.name.last) || a.name.short.localeCompare(b.name.short)).map(p => p.id)} />
  </div>
}

function Content({ route, small }: { route: Route; small: boolean }) {
  if (route.at === 'person' && family.get(route.id)) return <Profile id={route.id} />
  if (route.at !== 'view') return <Overview id={route.at === 'home' ? route.id : undefined} />
  const [id] = route.path, i = Number(id) - 1
  switch (route.view) {
    case 'tree': return id === 'everyone' ? <Everyone /> : <Diagram path={route.path} small={small} />
    case 'places': return <Places selected={towns.find(k => k === id) ?? 'winterfell'} />
    case 'artifacts': return arts.includes(id as Art) ? <Artifact art={id as Art} /> :
      <div class="book"><div class="rubric">Imagined scenes and objects</div><h1>Artifacts</h1><Gallery /></div>
    case 'timeline': return <Timeline i={i} />
    case 'summary': return story[i] ? <Story i={i} /> : <Cover />
  }
}

function Viewer() {
  const route = useRoute()
  const directory = route.at === 'view' && route.view === 'tree' && route.path[0] === 'everyone'
  useReadingPosition(route)
  useLayoutEffect(() => {
    // Browsers can leave a partly visible link clipped on Tab. Move only
    // the overflowing bar, keeping its rounded ends clear of the focus ring.
    const reveal = (event: FocusEvent) => {
      const link = event.target
      if (!(link instanceof HTMLAnchorElement) || !link.matches('nav.views > a:focus-visible')) return
      const bar = link.parentElement!
      if (bar.scrollWidth <= bar.clientWidth) return
      const box = bar.getBoundingClientRect(), tab = link.getBoundingClientRect()
      const inset = parseFloat(getComputedStyle(bar).paddingInlineStart)
      const left = tab.left - box.left - inset, right = tab.right - box.right + inset
      if (left < 0) bar.scrollLeft += Math.floor(left)
      else if (right > 0) bar.scrollLeft += Math.ceil(right)
    }
    document.addEventListener('focusin', reveal)
    return () => document.removeEventListener('focusin', reveal)
  }, [])
  // Keep the chosen cousin when switching between the two drawings.
  useLayoutEffect(() => {
    if (route.at !== 'view' || route.view !== 'tree') return
    const root = route.path.find(id => id === 'jon' || id === 'robin')
    if (!root) return
    const choose = (ev: MouseEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return
      const a = (ev.target as Element).closest<HTMLAnchorElement>('nav.pair a')
      if (!a) return
      ev.preventDefault()
      ev.stopPropagation()
      go({ ...route, path: a.hash === '#/tree/fan' ? ['fan',root] : [root] })
    }
    document.addEventListener('click', choose, true)
    return () => document.removeEventListener('click', choose, true)
  }, [route])
  const [small, setSmall] = useState(innerWidth <= 760)
  useLayoutEffect(() => {
    const check = () => {
      const large = parseFloat(getComputedStyle(document.documentElement).fontSize) > 22
      document.documentElement.toggleAttribute('data-large', large)
      setSmall(innerWidth <= 760 || large)
    }
    check()
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(check)
    })
    observer.observe(document.querySelector('header')!)
    addEventListener('resize', check)
    return () => { observer.disconnect(); cancelAnimationFrame(frame); removeEventListener('resize', check) }
  }, [directory])
  useLayoutEffect(() => {
    document.title = document.querySelector('h1')!.innerText.replaceAll('\n', ' ') + ' · House Stark'
    const keys = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.altKey || e.ctrlKey || e.metaKey) return
      if (route.at === 'person' && e.key === 'Escape') returnFromPerson()
      if (route.at === 'view' && route.view === 'summary') {
        const i = Number(route.path[0]) - 1
        const next = (story[i] ? i : -1) + (e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0)
        if (story[next] && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) location.hash = page(next)
        if (i === 0 && e.key === 'ArrowLeft') location.hash = '#/summary'
      }
    }
    addEventListener('keydown', keys)
    return () => removeEventListener('keydown', keys)
  }, [route])
  const header = <header><a href="#/">Game of Thrones<small>Unofficial demo</small></a><About /><Find /></header>
  return <>
    {directory && header}
    <div class="reader">
      {!directory && header}
      <main><Content route={route} small={small} /></main>
      <footer>Unofficial Game of Thrones demo. No affiliation or endorsement.</footer>
    </div>
    <Nav route={route.at === 'person' ? { at: 'everyone', id: null } : route.at === 'view' ? route : { at: 'above' }} small={false} inert={false} dim={false} covered={false} finding={false}
      onStart={() => {
        if (route.at === 'view') go({ ...route, path: route.view === 'tree' && route.path[0] === 'fan' ? ['fan'] : [], person: null })
        else go(route.at === 'person' ? { at: 'view', view: 'tree', path: [branchFor(route.id)], person: null } : { at: 'above' })
        document.querySelector('.reader')?.scrollTo(0, 0)
      }} />
  </>
}

openViews(shown)
keepTrail()
render(<Viewer />, document.getElementById('root')!)
