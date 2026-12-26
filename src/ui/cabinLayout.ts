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
    window: { left: 420, top: 52 },
    chart: { left: 560, top: 400 },
    book: { left: 280, top: 432 },
    tome: { left: 1080, top: 462 },
    dividers: { left: 830, top: 500 },
    coins: { left: 960, top: 616 },
    coins2: { left: 236, top: 664 },
  },
  portrait: {
    plank: { left: 180, top: 70 },
    window: { left: 140, top: 302 },
    chart: { left: 100, top: 740 },
    book: { left: 262, top: 930 },
    tome: { left: 40, top: 1010 },
    dividers: { left: 450, top: 850 },
    coins: { left: 190, top: 736 },
    coins2: { left: 250, top: 1190 },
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

/**
 * How far the caption is lifted off the stage's lower edge to clear the phone's gesture bar.
 * The stage is centred, so whatever room lies under it already counts.
 */
export const captionLift = (fit: CabinFit): string => {
  const roomBelow = (window.innerHeight - STAGE[fit.layout].height * fit.scale) / 2
  const drawnAt = fit.scale * tagZoomFor(fit)
  return `max(0px, (env(safe-area-inset-bottom) - ${roomBelow}px) / ${drawnAt})`
}

export const positionOf = (
  fit: CabinFit,
  thing: keyof (typeof POSITIONS)['landscape'],
): CSSProperties => POSITIONS[fit.layout][thing] ?? {}

/** Where the flame burns on the stage: the candle's light and the shadows it throws start here. */
export const CANDLE_FLAME: Record<CabinLayout, { x: number; y: number }> = {
  landscape: { x: 262, y: 480 },
  portrait: { x: 96, y: 800 },
}
