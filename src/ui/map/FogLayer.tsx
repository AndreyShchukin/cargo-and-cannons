import { memo, useMemo } from 'react'
import { SIGHT_RANGE } from '../../data/player.ts'
import { exploredCells, type FogMask } from '../../engine/fog.ts'
import { MASK_HEIGHT, MASK_WIDTH, softSeen } from './fogMask.ts'
import { MAP_INK } from './palette.ts'
import { MAP_HEIGHT, MAP_WIDTH, project, type MapPoint } from './projection.ts'

type FogLayerProps = {
  explored: FogMask
  /** Where the lookout stands: the ship sees around her between one day and the next. */
  sight: MapPoint | undefined
}

/** Map units per nautical mile, north to south (20 per degree, 60 miles per degree). */
const UNITS_PER_MILE = project({ lat: 0, lon: 0 }).y / 60 - project({ lat: 1, lon: 0 }).y / 60

/** How soft the edge of the lookout's circle is, in map units. */
const EDGE_SOFTNESS = 8

/** The fog is redrawn only once the ship has moved this far, in map units. */
export const SIGHT_STEP = 3

/** The seen sea as a soft grey picture: white is fog, black is clear. */
const seenCanvas = (explored: FogMask): HTMLCanvasElement => {
  const canvas = document.createElement('canvas')
  canvas.width = MASK_WIDTH
  canvas.height = MASK_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const seen = softSeen(exploredCells(explored))
  const image = context.createImageData(MASK_WIDTH, MASK_HEIGHT)
  for (let i = 0; i < seen.length; i++) {
    const grey = Math.round(255 * (1 - (seen[i] ?? 0)))
    image.data[i * 4] = grey
    image.data[i * 4 + 1] = grey
    image.data[i * 4 + 2] = grey
    image.data[i * 4 + 3] = 255
  }
  context.putImageData(image, 0, 0)
  return canvas
}

/** The seen sea plus the lookout's circle, as a picture for the mask. */
const maskPicture = (seen: HTMLCanvasElement, sight: MapPoint | undefined): string => {
  if (!sight) return seen.toDataURL()
  const canvas = document.createElement('canvas')
  canvas.width = MASK_WIDTH
  canvas.height = MASK_HEIGHT
  const context = canvas.getContext('2d')
  if (!context) return seen.toDataURL()
  context.drawImage(seen, 0, 0)
  context.scale(MASK_WIDTH / MAP_WIDTH, MASK_HEIGHT / MAP_HEIGHT)
  const radius = SIGHT_RANGE * UNITS_PER_MILE
  const outer = radius + EDGE_SOFTNESS
  const glow = context.createRadialGradient(sight.x, sight.y, 0, sight.x, sight.y, outer)
  glow.addColorStop(0, 'black')
  glow.addColorStop(Math.max(0, (radius - EDGE_SOFTNESS) / outer), 'black')
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  context.fillStyle = glow
  context.beginPath()
  context.arc(sight.x, sight.y, outer, 0, Math.PI * 2)
  context.fill()
  return canvas.toDataURL()
}

/** Faint diagonal hatching, as old charts shade unknown waters. */
const FogPattern = () => (
  <pattern id="fog-hatch" width="6" height="6" patternUnits="userSpaceOnUse">
    <path d="M0 6 L6 0" stroke={MAP_INK.brown} strokeWidth="0.35" opacity="0.35" />
  </pattern>
)

/**
 * Parchment over everything the player has not seen yet. Ports and the
 * ship are drawn above it; coasts, borders and names below. The soft edge
 * is a small picture worked out once per change, never a live blur, so a
 * phone does not redraw it on every frame.
 */
export const FogLayer = memo(({ explored, sight }: FogLayerProps) => {
  const seen = useMemo(() => seenCanvas(explored), [explored])
  const picture = useMemo(() => maskPicture(seen, sight), [seen, sight])
  return (
    <g pointerEvents="none">
      <defs>
        <FogPattern />
        <mask
          id="fog-mask"
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
        >
          <image href={picture} width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
        </mask>
      </defs>
      <g mask="url(#fog-mask)">
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill={MAP_INK.paper} />
        <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#fog-hatch)" />
      </g>
    </g>
  )
})
