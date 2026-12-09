import type { CSSProperties } from 'react'

/** How far the ship tilts its bow up or down when sailing north or south. */
const MAX_TILT = 16

/**
 * Old maps draw ships from the side, sailing left or right. The ship faces
 * east or west by its course and tilts a little when the course runs north
 * or south, instead of spinning like a compass needle.
 */
export const pose = (heading: number): { facing: 1 | -1; tilt: number } => {
  const course = ((heading % 360) + 360) % 360
  const facing = course < 180 ? 1 : -1
  const fromAbeam = facing === 1 ? course - 90 : 270 - course
  return { facing, tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, fromAbeam * 0.2)) * facing }
}

export const flipStyle = (facing: 1 | -1): CSSProperties => ({
  transform: `scaleX(${facing})`,
  transformBox: 'fill-box',
  transformOrigin: 'center',
  transition: 'transform 0.5s ease-in-out',
})
