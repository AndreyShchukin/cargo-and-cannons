import { SHIP_TYPES, type ShipTypeId } from '../../data/ships.ts'
import { repairCostPerPoint, type OwnedShip } from '../../engine/shipyard.ts'

/** Strakes the hull is shown in: each stands for a tenth of it. */
export const STRAKES = 10

/** The order damage shows in, scattered along the hull; the first ones break first. */
export const FIRST_BREAKS: readonly number[] = [6, 2, 8, 4, 0, 9, 3, 7, 1, 5]

/** Hull points behind one strake. */
export const strakePoints = (type: ShipTypeId): number =>
  Math.max(1, Math.ceil(SHIP_TYPES[type].hull / STRAKES))

/** How many strakes are holed: any damage at all shows as one. */
export const holedCount = ({ type, hull }: Pick<OwnedShip, 'type' | 'hull'>): number =>
  Math.min(STRAKES, Math.ceil((SHIP_TYPES[type].hull - hull) / strakePoints(type)))

/** A mended strake goes to the back of the queue, so that the one touched is the one made whole. */
export const mended = (breaks: readonly number[], strake: number): readonly number[] => [
  ...breaks.filter((each) => each !== strake),
  strake,
]

/** What the player pays for mending `points`, as the yard reckons it. */
export const mendingCost = (type: ShipTypeId, points: number, factor: number): number =>
  Math.ceil(points * repairCostPerPoint(type, factor))
