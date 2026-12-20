import { PORT_STATE } from '../data/states.ts'
import type { PortId } from '../data/ports.ts'
import type { ShipTypeId } from '../data/ships.ts'
import { PATENT_SHIPS, SHIP_LEVEL, TITLES, type Title } from '../data/titles.ts'
import { isFriendly, type Reputation } from './reputation.ts'

/** The highest title a captain of this level holds. */
export const titleOf = (level: number): Title =>
  TITLES.reduce((held, title) => (level >= title.level ? title : held), TITLES[0]!)

/** The next title ahead, if any. */
export const nextTitle = (level: number): Title | undefined =>
  TITLES.find((title) => title.level > level)

/** The title a ship of this class asks for. */
export const titleFor = (type: ShipTypeId): Title => titleOf(SHIP_LEVEL[type])

/** Skill points the titles bring on top of one a level. */
export const titlePoints = (level: number): number =>
  TITLES.reduce((sum, title) => sum + (level >= title.level ? title.bonusPoints : 0), 0)

export const needsPatent = (type: ShipTypeId): boolean => PATENT_SHIPS.includes(type)

export type CommandError = 'rank-too-low' | 'no-patent'

/**
 * Why a yard in this port would refuse the captain this ship, if it would:
 * his rank is too low, or the crown that builds her does not count him a friend.
 */
export const commandBar = (
  level: number,
  reputation: Reputation,
  portId: PortId,
  type: ShipTypeId,
): CommandError | undefined => {
  if (level < SHIP_LEVEL[type]) return 'rank-too-low'
  if (needsPatent(type) && !isFriendly(reputation, PORT_STATE[portId])) return 'no-patent'
  return undefined
}
