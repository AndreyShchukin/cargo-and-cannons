import type { WreckSize } from '../../data/wrecks.ts'
import type { MapPoint } from './projection.ts'

/** Wreckage as the player sees it on the map this frame. */
export type WreckSighting = { id: string; size: WreckSize; at: MapPoint }

export const WRECK_TITLE = {
  boat: 'Розбитий човен',
  merchant: 'Розбитий торговий корабель',
} as const satisfies Record<WreckSize, string>

/** «Розбитий човен» or «Розбитий торговий корабель», for screen readers. */
export const wreckLabel = (size: WreckSize): string => `Уламки: ${WRECK_TITLE[size].toLowerCase()}`
