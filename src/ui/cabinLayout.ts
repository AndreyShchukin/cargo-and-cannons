import { useEffect, useState, type CSSProperties } from 'react'

/** Layout of the start screen's cabin (CabinScene.tsx): the stage, where things lie, the fit. */

export type CabinLayout = 'landscape' | 'portrait'

export const STAGE: Record<CabinLayout, { width: number; height: number }> = {
  landscape: { width: 1280, height: 720 },
  portrait: { width: 720, height: 1280 },
}

/** Where each thing lies on the stage, per layout. */
const POSITIONS: Record<CabinLayout, Record<string, CSSProperties>> = {
  landscape: {
    plank: { left: 34, top: 72 },
    chart: { left: 610, top: 400 },
    book: { left: 310, top: 432 },
    tome: { left: 1130, top: 318 },
    dividers: { left: 880, top: 500 },
    coins: { left: 1010, top: 616 },
    coins2: { left: 236, top: 664 },
  },
  portrait: {
    plank: { left: 180, top: 70 },
    chart: { left: 90, top: 760 },
    book: { left: 150, top: 930 },
    tome: { left: 22, top: 556 },
    dividers: { left: 450, top: 850 },
    coins: { left: 520, top: 1030 },
    coins2: { left: 56, top: 1176 },
  },
}

/** Below this scale the stage is a phone: labels and the caption grow so they stay legible. */
const SMALL_SCALE = 0.75
const SMALL_TAG_ZOOM = 1.6

export type CabinFit = { layout: CabinLayout; scale: number }

const fitWindow = (): CabinFit => {
  const width = window.innerWidth
  const height = window.innerHeight
  const layout: CabinLayout = height > width ? 'portrait' : 'landscape'
  const stage = STAGE[layout]
  return { layout, scale: Math.min(width / stage.width, height / stage.height) }
}

/** The layout and scale that fit the window now, kept up to date on resize and turning. */
export const useCabinFit = (): CabinFit => {
  const [fit, setFit] = useState<CabinFit>(fitWindow)
  useEffect(() => {
    const update = () => setFit(fitWindow())
    window.addEventListener('resize', update)
    window.addEventListener('orientationchange', update)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('orientationchange', update)
    }
  }, [])
  return fit
}

/** The size labels and the caption are drawn at, so they stay legible on a phone. */
export const tagZoomFor = (fit: CabinFit): number => (fit.scale < SMALL_SCALE ? SMALL_TAG_ZOOM : 1)

export const positionOf = (
  fit: CabinFit,
  thing: keyof (typeof POSITIONS)['landscape'],
): CSSProperties => POSITIONS[fit.layout][thing] ?? {}

/** Where the flame burns on the stage: the candle's light and the shadows it throws start here. */
export const CANDLE_FLAME: Record<CabinLayout, { x: number; y: number }> = {
  landscape: { x: 262, y: 480 },
  portrait: { x: 96, y: 800 },
}
