import { useEffect, useRef, useState } from 'react'
import { MIN_RIBBON_SCALE } from './useStageScale.ts'

/** Phones held upright: the scenes fill the screen's height and scroll sideways. */
const PHONE_QUERY = '(max-width: 639px)'

/** Largest scale a filled scene grows to, so tall phones don't blur the picture. */
const MAX_FILL_SCALE = 1.25

export const usePhoneUpright = (): boolean => {
  const [matches, setMatches] = useState(() => window.matchMedia?.(PHONE_QUERY).matches ?? false)
  useEffect(() => {
    const query = window.matchMedia?.(PHONE_QUERY)
    if (!query) return
    const update = () => setMatches(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return matches
}

/**
 * How far a fixed-size stage is scaled: to the frame's width, or in a
 * panorama to its height, so the scene is as tall as the screen allows.
 */
export const useSceneScale = (width: number, height: number, isPanorama: boolean) => {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const box = entry.contentRect
      if (!isPanorama) setScale(box.width / width)
      else if (box.height > 0)
        setScale(Math.min(MAX_FILL_SCALE, Math.max(MIN_RIBBON_SCALE, box.height / height)))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [width, height, isPanorama])
  return { frame, scale }
}
