import { describe, expect, it } from 'vitest'
import { FOG_GRID } from '../src/engine/fog.ts'
import { MASK_HEIGHT, MASK_SCALE, MASK_WIDTH, softSeen } from '../src/ui/map/fogMask.ts'

const CELLS = FOG_GRID.cols * FOG_GRID.rows

describe('soft fog mask', () => {
  it('is clear nowhere when nothing is seen, and everywhere when all is', () => {
    expect(softSeen(new Uint8Array(CELLS)).reduce((a, b) => Math.max(a, b))).toBe(0)
    expect(softSeen(new Uint8Array(CELLS).fill(1)).reduce((a, b) => Math.min(a, b))).toBeCloseTo(1)
  })

  it('draws the southernmost row at the bottom, with a soft edge', () => {
    const cells = new Uint8Array(CELLS)
    for (let col = 0; col < FOG_GRID.cols; col++) cells[col] = 1
    const seen = softSeen(cells)
    const at = (y: number) => seen[y * MASK_WIDTH + MASK_WIDTH / 2] ?? -1
    expect(at(MASK_HEIGHT - 1)).toBeGreaterThan(0.6)
    expect(at(0)).toBe(0)
    const edge = MASK_HEIGHT - MASK_SCALE
    expect(at(edge)).toBeGreaterThan(0.2)
    expect(at(edge)).toBeLessThan(0.8)
  })
})
