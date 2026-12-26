import { GOOD_IDS, type GoodId } from '../../data/goods.ts'
import type { PortId } from '../../data/ports.ts'
import { WORKSHOPS, workshopsIn, type WorkshopId } from '../../data/workshops.ts'
import { portsWithHoldings, workshopsOwnedIn } from '../../engine/budget.ts'
import {
  dailyOutput,
  daysOfInputLeft,
  freeWarehouseSpace,
  missingInputs,
  openedIn,
  ownedWorkshop,
  ownsWorkshop,
  rebuildDoneDay,
  warehouseCapacityIn,
  warehouseIn,
  warehouseLevelIn,
  workshopLevelOf,
} from '../../engine/production.ts'
import { holdingIn, rentIn } from '../../engine/realEstate.ts'
import { stewardIn } from '../../engine/stewards.ts'
import { emptyCargo, totalUnits, type Cargo } from '../../engine/trade.ts'
import { dockedPort, type GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import type { YardSpotId } from '../yard/yardLayout.ts'

const EMPTY_CARGO = emptyCargo()

export const isWorkshop = (spot: YardSpotId): spot is WorkshopId => spot in WORKSHOPS

export type WorkshopDay = {
  level: number
  output: GoodId
  /** Units it makes a day; none when it stands idle. */
  made: number
  /** Days its raw goods will last. */
  inputDays: number
  /** Raw goods it stands idle for; empty when the storehouse is simply full. */
  missing: readonly GoodId[]
  /** The day its rebuilding ends, if it is being rebuilt. */
  doneDay?: number | undefined
}

export const workshopDay = (
  { estate }: GameState,
  workshopId: WorkshopId,
): WorkshopDay => {
  const { portId } = WORKSHOPS[workshopId]
  const workshop = ownedWorkshop(estate, workshopId)
  const stock = warehouseIn(estate, portId) ?? EMPTY_CARGO
  const opened = openedIn(estate, workshopId)
  const room = freeWarehouseSpace(stock, warehouseCapacityIn(estate, portId))
  return {
    level: workshopLevelOf(estate, workshopId),
    output: workshop.output,
    made: dailyOutput(workshop, stock, opened, room),
    inputDays: daysOfInputLeft(workshop, stock, opened),
    missing: missingInputs(workshop, stock, opened),
    doneDay: rebuildDoneDay(estate, workshopId),
  }
}

export type Lot = { goodId: GoodId; quantity: number }

/** What lies in a storehouse, the biggest lots first. */
export const lotsIn = (cargo: Cargo): Lot[] =>
  GOOD_IDS.flatMap((goodId) => {
    const { quantity } = cargo[goodId]
    return quantity > 0 ? [{ goodId, quantity }] : []
  }).sort((a, b) => b.quantity - a.quantity)

/** Whether the place is the player's. */
export const isOwned = ({ estate }: GameState, portId: PortId, spot: YardSpotId): boolean => {
  if (isWorkshop(spot)) return ownsWorkshop(estate, spot)
  switch (spot) {
    case 'warehouse':
      return warehouseLevelIn(estate, portId) > 0
    case 'houses':
      return holdingIn(estate, portId).houses > 0
    case 'land':
      return holdingIn(estate, portId).hasManor
    case 'steward':
      return stewardIn(estate, portId) !== undefined
  }
}

/** What a mark over a place says: it needs the captain, or it has money for him. */
export type Mark = 'trouble' | 'money'

const isFull = ({ estate }: GameState, portId: PortId): boolean => {
  const warehouse = warehouseIn(estate, portId)
  return (
    warehouse !== undefined && totalUnits(warehouse) >= warehouseCapacityIn(estate, portId)
  )
}

export const markOf = (game: GameState, portId: PortId, spot: YardSpotId): Mark | undefined => {
  if (!isOwned(game, portId, spot)) return undefined
  if (isWorkshop(spot)) return workshopDay(game, spot).made > 0 ? undefined : 'trouble'
  if (spot === 'warehouse') return isFull(game, portId) ? 'trouble' : undefined
  if (spot === 'houses') return holdingIn(game.estate, portId).till > 0 ? 'money' : undefined
  return undefined
}

export type PortFlag = { tone: 'bad' | 'gold' | 'calm'; text: string }

/** The one thing to know about a port from afar: trouble first, then money waiting there. */
export const flagOf = (game: GameState, portId: PortId): PortFlag => {
  const isIdle = workshopsOwnedIn(game.estate, portId).some(
    (id) => workshopDay(game, id).made === 0,
  )
  if (isIdle) return { tone: 'bad', text: 'простій' }
  if (isFull(game, portId)) return { tone: 'bad', text: 'склад повний' }
  const { till } = holdingIn(game.estate, portId)
  if (till > 0) return { tone: 'gold', text: `у касі ${formatAmount(till)}` }
  return { tone: 'calm', text: 'усе гаразд' }
}

/** The port to show first: the one the ship lies in, else one in trouble, else the first. */
export const firstPort = (game: GameState): PortId | undefined => {
  const ports = portsWithHoldings(game.estate)
  const here = dockedPort(game)
  if (here && ports.includes(here)) return here
  return ports.find((portId) => flagOf(game, portId).tone === 'bad') ?? ports[0]
}

/** The port in a few sentences, before any of its buildings is touched. */
export const portWords = (game: GameState, portId: PortId): string => {
  const { estate } = game
  const { houses, till } = holdingIn(estate, portId)
  const owned = workshopsOwnedIn(estate, portId)
  const working = owned.filter((id) => workshopDay(game, id).made > 0).length
  const warehouse = warehouseIn(estate, portId)
  return [
    owned.length > 0 && `Майстерень ${owned.length}, працює ${working}.`,
    warehouse &&
      `На складі ${formatAmount(totalUnits(warehouse))} з ${formatAmount(warehouseCapacityIn(estate, portId))}.`,
    houses > 0 &&
      `Оренда ${formatDucats(houses * rentIn(estate, portId, game.towns))} на день.`,
    till > 0 && `У міській касі чекає ${formatDucats(till)}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

/** The places of a port's yard, as many workshops as the port has. */
export const workshopIdsIn = (portId: PortId): WorkshopId[] =>
  workshopsIn(portId).map(({ id }) => id)
