import { useSyncExternalStore } from 'react'

/** Tailwind's `lg`: from here the paper lies over the picture. */
const WIDE = '(min-width: 64rem)'

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

export const useIsWide = (): boolean =>
  useSyncExternalStore(subscribe, () => window.matchMedia(WIDE).matches)
