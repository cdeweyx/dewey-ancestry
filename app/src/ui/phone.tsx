import { useEffect, useState } from 'preact/hooks'
import qrcode from 'qrcode-generator'

const phone = async (method: string) => (await fetch('phone', { method, headers: { 'x-dewey': '1' } })).json() as Promise<{ on: boolean; url?: string; password?: string; why?: string }>
export const onThisMac = () => ['localhost', '127.0.0.1'].includes(location.hostname) && !(matchMedia('(pointer: coarse)').matches && innerWidth < 760)

/** Off until somebody on this Mac starts it. It has no button anywhere: it's at #/phone. */
export function Phone() {
  const [state, setState] = useState<{ on: boolean; url?: string; password?: string; why?: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const say = (m: string) => { setBusy(true); phone(m).then(setState, () => setState({ on: false, why: 'The site on this Mac has stopped. Open it again from the app.' })).finally(() => setBusy(false)) }
  useEffect(() => say('GET'), [])
  const qr = state?.on && state.url ? (() => { const q = qrcode(0, 'M'); q.addData(state.url!); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) })() : ''
  if (state?.on) return (
    <main class="phone pane phone-page"><h1>On Your Phone</h1>
      <div class="qr" role="img" aria-label={`Code for ${state.url}`} dangerouslySetInnerHTML={{ __html: qr }} />
      <ol><li>Join the same Wi-Fi as this Mac.</li><li>Point the phone’s camera at the code, or go to <b class="addr">{state.url}</b></li><li>Type this password: <b class="pass">{state.password}</b></li></ol>
      <p class="note">It stops when you press Stop, or close the site on this Mac. Use it on your own Wi-Fi, since the password is the only lock.</p>
      <button class="btn main" disabled={busy} onClick={() => say('DELETE')}>Stop</button>
      <a href="#/">Back to the Family</a>
    </main>
  )
  return (
    <main class="phone pane phone-page"><h1>On Your Phone</h1>
      <p>This lets a phone on your Wi-Fi open the family from this Mac. It’s off until you start it, and it needs a new password each time.</p>
      {state?.why && <p role="alert" class="warn">{state.why}</p>}
      <button class="btn main" disabled={busy || !state} onClick={() => say('POST')}>Start</button>
      <a href="#/">Back to the Family</a>
    </main>
  )
}
