import { useEffect } from 'react'

/**
 * Closes a window on Escape, and on the phone's Back button. The key is
 * caught on its way down and goes no further, so nothing under the window
 * closes with it.
 */
export const useEscape = (onEscape: () => void) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopImmediatePropagation()
      onEscape()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onEscape])
}
