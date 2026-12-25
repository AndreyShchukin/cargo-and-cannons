import { MANORS, MAX_HOUSES_PER_PORT } from '../../data/realEstate.ts'
import type { PortId } from '../../data/ports.ts'
import { WAREHOUSE_LEVELS, WORKSHOPS, workshopsIn, type WorkshopId } from '../../data/workshops.ts'
import {
  dailyOutput,
  freeWarehouseSpace,
  missingInputs,
  openedIn,
  ownedWorkshop,
  ownsWorkshop,
  warehouseCapacityIn,
  warehouseIn,
  warehouseLevelIn,
  workshopLevelOf,
} from '../../engine/production.ts'
import { holdingIn } from '../../engine/realEstate.ts'
import { stewardIn } from '../../engine/stewards.ts'
import { totalUnits } from '../../engine/trade.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import type { YardState } from './art/town.ts'
import type { YardSpotId } from './yardLayout.ts'

type Work = { isWorking: boolean; isStarved: boolean }

/** Whether the player's workshop has something to do today, and if not, whether for want of input. */
const workOf = (game: GameState, portId: PortId, workshopId: WorkshopId): Work => {
  const warehouse = warehouseIn(game.estate, portId)
  if (!warehouse || !ownsWorkshop(game.estate, workshopId)) return { isWorking: false, isStarved: false }
  const workshop = ownedWorkshop(game.estate, workshopId)
  const opened = openedIn(game.estate, workshopId)
  const room = freeWarehouseSpace(warehouse, warehouseCapacityIn(game.estate, portId))
  return {
    isWorking: dailyOutput(workshop, warehouse, opened, room) > 0,
    isStarved: missingInputs(workshop, warehouse, opened).length > 0,
  }
}

/** What the picture of the yard has to show today. */
export const yardStateOf = (game: GameState, portId: PortId): YardState => {
  const warehouse = warehouseIn(game.estate, portId)
  const holding = holdingIn(game.estate, portId)
  return {
    portId,
    workshops: workshopsIn(portId).map(({ id }) => ({
      id,
      level: ownsWorkshop(game.estate, id) ? workshopLevelOf(game.estate, id) : 1,
      isOwned: ownsWorkshop(game.estate, id),
      isWorking: workOf(game, portId, id).isWorking,
    })),
    houses: holding.houses,
    hasManor: holding.hasManor,
    warehouseLevel: warehouse ? warehouseLevelIn(game.estate, portId) : 0,
    // In eighths, as many as there are goods to pile up outside: the picture is not redrawn for less.
    fill: warehouse
      ? Math.ceil((8 * totalUnits(warehouse)) / warehouseCapacityIn(game.estate, portId)) / 8
      : 0,
    steward: stewardIn(game.estate, portId)?.name,
  }
}

const isWorkshopSpot = (spot: YardSpotId): spot is WorkshopId => spot in WORKSHOPS

export const yardLabel = (portId: PortId, spot: YardSpotId): string => {
  if (isWorkshopSpot(spot)) return WORKSHOPS[spot].name
  if (spot === 'land') return MANORS[portId].name
  return { warehouse: 'Склад', houses: 'Будинки', steward: 'Управитель' }[spot]
}

const workshopNote = (game: GameState, portId: PortId, id: WorkshopId): string => {
  if (!ownsWorkshop(game.estate, id)) return `продається за ${formatDucats(WORKSHOPS[id].price)}`
  const { isWorking, isStarved } = workOf(game, portId, id)
  if (isWorking) return `працює, рівень ${workshopLevelOf(game.estate, id)}`
  return isStarved ? 'стоїть, бракує сировини' : 'стоїть, склад повний'
}

/** How things stand at each place of the yard, in a few words. */
export const yardNote = (game: GameState, portId: PortId, spot: YardSpotId): string => {
  if (isWorkshopSpot(spot)) return workshopNote(game, portId, spot)
  const holding = holdingIn(game.estate, portId)
  switch (spot) {
    case 'warehouse': {
      const warehouse = warehouseIn(game.estate, portId)
      return warehouse
        ? `зайнято ${formatAmount(totalUnits(warehouse))} з ${formatAmount(warehouseCapacityIn(game.estate, portId))}`
        : `продається за ${formatDucats(WAREHOUSE_LEVELS[0].price)}`
    }
    case 'houses':
      return holding.till > 0
        ? `твоїх ${holding.houses} з ${MAX_HOUSES_PER_PORT}, плати чекає ${formatDucats(holding.till)}`
        : `твоїх ${holding.houses} з ${MAX_HOUSES_PER_PORT}`
    case 'land':
      return holding.hasManor ? 'твоя земля, врожай іде на склад' : 'земля на продаж'
    case 'steward':
      return stewardIn(game.estate, portId)?.name ?? 'місце вільне, наймають у таверні'
  }
}
