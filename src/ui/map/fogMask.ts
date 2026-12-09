import { FOG_GRID } from '../../engine/fog.ts'

/** Mask pixels per fog cell, each way. */
export const MASK_SCALE = 4

/** How soft the edge of the fog is, in mask pixels (two box blurs of this radius). */
const BLUR_RADIUS = 3

export const MASK_WIDTH = FOG_GRID.cols * MASK_SCALE
export const MASK_HEIGHT = FOG_GRID.rows * MASK_SCALE

/** One pass of a box blur along rows (step 1) or columns (step = width). */
const boxBlur = (
  source: Float32Array,
  target: Float32Array,
  lines: number,
  length: number,
  lineStep: number,
  step: number,
): void => {
  const span = BLUR_RADIUS * 2 + 1
  for (let line = 0; line < lines; line++) {
    const base = line * lineStep
    let sum = 0
    for (let i = -BLUR_RADIUS; i <= BLUR_RADIUS; i++) {
      sum += source[base + Math.min(length - 1, Math.max(0, i)) * step] ?? 0
    }
    for (let i = 0; i < length; i++) {
      target[base + i * step] = sum / span
      const out = Math.max(0, i - BLUR_RADIUS)
      const into = Math.min(length - 1, i + BLUR_RADIUS + 1)
      sum += (source[base + into * step] ?? 0) - (source[base + out * step] ?? 0)
    }
  }
}

/**
 * How much of each mask pixel the player has seen, 0–1, with soft edges.
 * Rows run north to south, as the map is drawn; the fog grid runs from the south.
 */
export const softSeen = (cells: Uint8Array): Float32Array => {
  const { cols, rows } = FOG_GRID
  const a = new Float32Array(MASK_WIDTH * MASK_HEIGHT)
  for (let y = 0; y < MASK_HEIGHT; y++) {
    const row = rows - 1 - Math.floor(y / MASK_SCALE)
    for (let x = 0; x < MASK_WIDTH; x++) {
      a[y * MASK_WIDTH + x] = cells[row * cols + Math.floor(x / MASK_SCALE)] ?? 0
    }
  }
  const b = new Float32Array(a.length)
  for (let pass = 0; pass < 2; pass++) {
    boxBlur(a, b, MASK_HEIGHT, MASK_WIDTH, MASK_WIDTH, 1)
    boxBlur(b, a, MASK_WIDTH, MASK_HEIGHT, 1, MASK_WIDTH)
  }
  return a
}
