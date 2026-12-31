import { useLayoutEffect, useRef } from 'preact/hooks'
import { pushOver } from '../app/src/route.ts'

// Give the native dialog a same-URL step. Back and Escape consume that
// step, so the underlying view keeps its scroll position and focus.
export function useDialog(name: string) {
  const ref = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const closing = useRef(false)
  const open = (e: Event) => {
    if (document.querySelector('dialog[open]')) return
    // A keyboard shortcut can open search far below the header.
    opener.current = e.type === 'keydown' && e.target instanceof HTMLElement &&
      e.target.matches('a, button, select, input') ? e.target : trigger.current
    pushOver({ over: name })
    ref.current!.showModal()
  }
  const dismiss = () => {
    if (closing.current || history.state?.over !== name) return
    closing.current = true
    history.back()
  }
  useLayoutEffect(() => {
    const dialog = ref.current!
    const sync = () => {
      closing.current = false
      if (history.state?.over === name) {
        if (!dialog.open) dialog.showModal()
      } else if (dialog.open) {
        dialog.close()
        const target = opener.current?.isConnected ? opener.current : trigger.current
        target?.focus({ preventScroll: true })
      }
    }
    const cancel = (e: Event) => { e.preventDefault(); dismiss() }
    sync()
    addEventListener('popstate', sync)
    dialog.addEventListener('cancel', cancel)
    return () => {
      removeEventListener('popstate', sync)
      dialog.removeEventListener('cancel', cancel)
    }
  }, [name])
  return { ref, trigger, open, dismiss }
}
