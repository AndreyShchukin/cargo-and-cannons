/** How a pile of goods is drawn: more pieces, stacked higher, the more there is of it. */

/** Pieces in each row, the bottom one first, from this quantity up. */
const HEAPS = [
  { from: 250, rows: [4, 3, 2, 1] },
  { from: 100, rows: [4, 3, 1] },
  { from: 40, rows: [3, 2, 1] },
  { from: 15, rows: [3, 1] },
  { from: 5, rows: [2, 1] },
  { from: 2, rows: [2] },
  { from: 0, rows: [1] },
] as const satisfies readonly { from: number; rows: readonly number[] }[]

const PIECE = 48
const STEP_ASIDE = 27
const STEP_UP = 25

export type Heap = {
  width: number
  height: number
  /** Where each piece stands, those behind first. */
  pieces: readonly { x: number; y: number }[]
}

export const heapOf = (quantity: number): Heap => {
  const rows: readonly number[] = HEAPS.find(({ from }) => quantity >= from)?.rows ?? [1]
  const widest = Math.max(...rows)
  const width = PIECE + (widest - 1) * STEP_ASIDE
  const height = PIECE + (rows.length - 1) * STEP_UP
  const pieces = rows.flatMap((count, row) =>
    Array.from({ length: count }, (_, index) => ({
      x: ((widest - count) * STEP_ASIDE) / 2 + index * STEP_ASIDE,
      y: height - PIECE - row * STEP_UP,
    })),
  )
  return { width, height, pieces: pieces.reverse() }
}
