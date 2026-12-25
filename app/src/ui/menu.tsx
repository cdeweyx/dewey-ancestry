import { useEffect, useRef, useState } from 'preact/hooks'
import qrcode from 'qrcode-generator'
import type { Settings } from '../settings.ts'
import { trapTab } from './bits.tsx'
import { Icon } from './icons.tsx'

const phone = async (method: string) => (await fetch('phone', { method, headers: { 'x-dewey': '1' } })).json() as Promise<{ on: boolean; url?: string; password?: string; why?: string }>
export const onThisMac = () => ['localhost', '127.0.0.1'].includes(location.hostname) && !(matchMedia('(pointer: coarse)').matches && innerWidth < 760)

export function Menu({ s, set, onClose, onShow, onList, onLearn, showing }: { s: Settings; set(p: Partial<Settings>): void; onClose(): void; onShow: (() => void) | null; onList(): void; onLearn: (() => void) | null; showing: boolean }) {
  const [page, setPage] = useState<'menu' | 'phone' | 'labels'>('menu')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { box.current?.focus() }, [page])
  return (
    <div class="finder-wrap menu-wrap" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div class="menu pane" role="dialog" aria-modal="true" aria-label={page === 'menu' ? 'More' : page === 'phone' ? 'On your phone' : 'What the labels mean'} tabIndex={-1} ref={box} onKeyDown={(e) => { trapTab(e); if (e.key === 'Escape') { e.stopPropagation(); page === 'menu' ? onClose() : setPage('menu') } }}>
        <div class="menu-top">
          {page !== 'menu' && <button class="icon-btn" onClick={() => setPage('menu')} aria-label="Back"><Icon name="back" /></button>}
          <h2>{page === 'menu' ? 'More' : page === 'phone' ? 'On your phone' : 'What the labels mean'}</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {page === 'menu' && <>
          <ul class="menu-list">
            {onShow && !showing && <li><button onClick={onShow}><Icon name="screen" /><span><b>Show the family on a big screen</b><small>A short path through the best parts. You press Next.</small></span></button></li>}
            {onThisMac() && <li><button onClick={() => setPage('phone')}><Icon name="phone" /><span><b>Open it on your phone</b><small>On the same Wi-Fi, with a password</small></span></button></li>}
            <li><button onClick={onList}><Icon name="list" /><span><b>Read it as a list</b><small>Everyone, in large type, with no flying</small></span></button></li>
            <li><button onClick={() => setPage('labels')}><Icon name="page" /><span><b>What the labels mean</b><small>On record, Probably, Family story</small></span></button></li>
            {onLearn && <li><button onClick={onLearn}><Icon name="everyone" /><span><b>Show me how to fly again</b></span></button></li>}
          </ul>
          <fieldset class="seg wide"><legend>Text size</legend>{(['Normal', 'Large', 'Largest'] as const).map((t, i) => <label key={t}><input type="radio" name="text" checked={s.text === i} onChange={() => set({ text: i as 0 | 1 | 2 })} /><span>{t}</span></label>)}</fieldset>
          <label class="switch"><input type="checkbox" role="switch" checked={s.still} onChange={(e) => set({ still: e.currentTarget.checked })} /><span>Less motion<small>Fades between places</small></span></label>
        </>}
        {page === 'labels' && <dl class="labels">
          <dt>On record</dt><dd>Somebody has read a record that says so.</dd>
          <dt>Probably</dt><dd>The records point that way, and none says it outright.</dd>
          <dt>Family story</dt><dd>Somebody told it, or it’s only in a family tree. A faint person has at least one step like this between you and them.</dd>
          <dt>We don’t know</dt><dd>Nobody has found it yet.</dd>
          <dt>In the family tree</dt><dd>It was typed into the tree, and we haven’t checked it against a record.</dd>
        </dl>}
        {page === 'phone' && <Phone />}
      </div>
    </div>
  )
}

function Phone() {
  const [state, setState] = useState<{ on: boolean; url?: string; password?: string; why?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const say = (m: string) => { setBusy(true); phone(m).then(setState, () => setState({ on: false, why: 'The site on this Mac has stopped. Open it again from the app.' })).finally(() => setBusy(false)) }
  useEffect(() => say('GET'), [])
  const qr = state?.on && state.url ? (() => { const q = qrcode(0, 'M'); q.addData(state.url!); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) })() : ''
  if (state?.on) return (
    <div class="phone">
      <div class="qr" role="img" aria-label={`Code for ${state.url}`} dangerouslySetInnerHTML={{ __html: qr }} />
      <ol><li>Join the same Wi-Fi as this Mac.</li><li>Point the phone’s camera at the code, or go to <b class="addr">{state.url}</b></li><li>Type this password: <b class="pass">{state.password}</b></li></ol>
      <p class="note">It stops when you press Stop, or close the site on this Mac. Use it on your own Wi-Fi, since the password is the only lock.</p>
      <button class="btn main" disabled={busy} onClick={() => say('DELETE')}>Stop</button>
    </div>
  )
  return (
    <div class="phone">
      <p>This lets a phone on your Wi-Fi open the family from this Mac. It’s off until you start it, and it needs a new password each time.</p>
      {state?.why && <p role="alert" class="warn">{state.why}</p>}
      <button class="btn main" disabled={busy || !state} onClick={() => say('POST')}>Start</button>
    </div>
  )
}
