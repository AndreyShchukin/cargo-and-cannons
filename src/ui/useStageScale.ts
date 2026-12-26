import { useEffect, useRef, useState } from 'react'

/** Below this scale the ribbons are too small to read; phones in portrait use the list instead. */
export const MIN_RIBBON_SCALE = 0.5
/** Ribbons are enlarged on small scenes so their text stays at least this share of full size. */
const RIBBON_FLOOR = 0.8
const RIBBON_MAX_ZOOM = 1.35
/** The harbour has no list beside it on a phone held sideways, so its ribbons stay on a smaller picture. */
export const MIN_HARBOUR_RIBBON_SCALE = 0.38

/** On a scene below MIN_RIBBON_SCALE the ribbons stop shrinking with it. */
export const ribbonZoomFor = (scale: number): number =>
  scale < MIN_RIBBON_SCALE
    ? (RIBBON_MAX_ZOOM * MIN_RIBBON_SCALE) / scale
    : Math.min(RIBBON_MAX_ZOOM, Math.max(1, RIBBON_FLOOR / scale))

/** How far a fixed-size stage `width` pixels wide is shrunk or grown to fill the width it is given. */
export const useStageScale = (width: number) => {
  const frame = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useEffect(() => {
    const element = frame.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [width])
  return { frame, scale }
}
