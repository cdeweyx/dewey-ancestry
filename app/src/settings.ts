import { useEffect, useState } from 'preact/hooks'

export interface Settings { text: 0 | 1 | 2; still: boolean; learned: boolean }
const KEY = 'dewey-settings'
const systemStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function load(): Settings {
  let saved: Partial<Settings> = {}
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* private window */ }
  return { text: saved.text === 1 || saved.text === 2 ? saved.text : 0, still: typeof saved.still === 'boolean' ? saved.still : systemStill(), learned: saved.learned === true }
}

export function useSettings(): [Settings, (s: Partial<Settings>) => void] {
  const [s, set] = useState(load)
  useEffect(() => {
    document.documentElement.dataset.text = String(s.text)
    document.documentElement.dataset.still = String(s.still)
  }, [s])
  return [s, (part) => set((was) => { const now = { ...was, ...part }; try { localStorage.setItem(KEY, JSON.stringify(now)) } catch { /* still works, just isn't kept */ } return now })]
}

/** A phone, or anything else held upright and narrow, or lying down and short. */
export function useSmall(): boolean {
  const q = '(max-width: 760px), (max-height: 480px) and (pointer: coarse)'
  const [small, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return small
}
export function useTall(): boolean {
  const q = '(max-width: 760px) and (orientation: portrait)'
  const [tall, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q); const f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return tall
}
