import { useEffect, useState } from 'preact/hooks'

/** Text size is the browser's own, and so is less motion: there are no switches for either here. */
export interface Settings { still: boolean; learned: boolean }
const KEY = 'dewey-settings'
const systemStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

function load(): Settings {
  let saved: Partial<Settings> = {}
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* private window */ }
  return { still: systemStill(), learned: saved.learned === true }
}

export function useSettings(): [Settings, (s: Partial<Settings>) => void] {
  const [s, set] = useState(load)
  useEffect(() => {
    document.documentElement.dataset.still = String(s.still)
  }, [s])
  useEffect(() => { const m = matchMedia('(prefers-reduced-motion: reduce)'), f = () => set((was) => ({ ...was, still: m.matches })); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return [s, (part) => set((was) => { const now = { ...was, ...part }; try { localStorage.setItem(KEY, JSON.stringify({ learned: now.learned })) } catch { /* still works, just isn't kept */ } return now })]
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
