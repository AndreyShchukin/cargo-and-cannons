/** What the drawn scenes of the rare finds have in common. */

export const INK = '#2f1e0f'

/** Shirts of the sailors ashore, one after another. */
export const SHIRTS = ['#e8ddc0', '#7a4a3a', '#5a7078', '#b48a4e'] as const

export type PlacedProps = { x: number; y: number; scale?: number; isFlipped?: boolean }

export const placed = ({ x, y, scale = 1, isFlipped = false }: PlacedProps): string =>
  `translate(${x} ${y}) scale(${isFlipped ? -scale : scale} ${scale})`
