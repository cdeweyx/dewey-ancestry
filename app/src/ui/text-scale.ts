import { useLayoutEffect, useState } from 'preact/hooks'

const read = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 17

/** Drawings measure in CSS pixels. A text-only resize changes the rem without resizing the window. */
export function watchTextScale(change: (scale: number) => void) {
  const unit = document.createElement('span')
  unit.style.cssText = 'position:fixed;visibility:hidden;width:1rem;height:0'
  document.body.append(unit)
  const observer = new ResizeObserver(() => change(read()))
  observer.observe(unit)
  return () => { observer.disconnect(); unit.remove() }
}

export function useTextScale() {
  const [scale, setScale] = useState(read)
  useLayoutEffect(() => watchTextScale(setScale), [])
  return scale
}
