import { SAILOR_HIRE_PRICE } from '../data/crew.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import {
  FREE_CITY_FOUNDING_XP,
  FREE_CITY_LEVEL,
  FREE_CITY_SETTLERS_SIZE,
} from '../data/freeCity.ts'
import {
  FREE_PORT_FOUNDING_XP,
  FREE_PORT_LEVEL,
  FREE_PORT_SETTLERS_SIZE,
} from '../data/freePort.ts'
import {
  TOWN_FOUNDING_XP,
  TOWN_LEVEL,
  TOWN_REPAIR_SHARE,
  TOWN_SETTLERS_SIZE,
} from '../data/town.ts'
import { BARREL_PRICE, RATIONS_PER_BARREL } from '../data/supplies.ts'
import {
  BOAT_CREW,
  BOAT_FISH,
  BOAT_SILVER,
  BOAT_XP,
  FOUNDING_XP,
  REQUEST_XP,
  TAVERN_SAILORS,
  VILLAGE_LEVEL,
  type BoatChoice,
  type MarketGoodId,
  type Request,
} from '../data/village.ts'
import { BOAT_LOSS } from '../data/secrecy.ts'
import { DRAUGHT_REPAIR_SHARE } from '../data/oldQuarter.ts'
import type { BuildingId } from '../data/island.ts'
import { moveHome } from '../engine/bank.ts'
import { gainXp, levelOf, profitXp, repairFactorOf } from '../engine/career.ts'
import { withDrill } from '../engine/crew.ts'
import { noteSold } from '../engine/deeds.ts'
import { isBuilt, isCampComplete, peopleOf } from '../engine/island.ts'
import { withChange } from '../engine/secrecy.ts'
import { settlerCount, settlersIn, type Settlers } from '../engine/settlers.ts'
import { repairShip } from '../engine/shipyard.ts'
import { affordableChests, barrelsToTopUp, buyMedicine } from '../engine/supplies.ts'
import { addToLot, freeHoldSpace } from '../engine/trade.ts'
import {
  areGoalsMet,
  CATCH_PRICE,
  createFreeCity,
  createFreePort,
  createTown,
  createVillage,
  hasFind,
  homesFree,
  isBoatWaiting,
  requestNow,
  secrecyOf,
  stallRoom,
  tidyName,
  villagePrice,
  villageSailors,
  withCity,
  withClueLeft,
  withSecrecy,
  woodForHull,
  type Village,
} from '../engine/village.ts'
import { dockedPort, skilledSpeed, type GameState } from './game.ts'
import { canLandOnIsland, withoutGoods } from './island.ts'

/** The village as the player deals with it: its name, its people, its market, tavern and workshop. */

/** The camp stands, the winter is behind, and the captain is known well enough for people to follow. */
export const canFoundVillage = ({ island, career }: GameState): boolean =>
  island !== undefined &&
  !island.village &&
  isCampComplete(island) &&
  island.winter !== undefined &&
  levelOf(career) >= VILLAGE_LEVEL

export const foundVillage = (state: GameState, name: string): GameState => {
  const { island } = state
  const kept = tidyName(name)
  if (!island || !kept || !canLandOnIsland(state) || !canFoundVillage(state)) return state
  const village = createVillage(kept, state.day, peopleOf(island))
  return {
    ...state,
    career: gainXp(state.career, FOUNDING_XP),
    island: { ...island, village },
  }
}

/** The village, if the captain stands in it. */
export const villageHere = (state: GameState): Village | undefined =>
  canLandOnIsland(state) ? state.island?.village : undefined

export const withVillage = (state: GameState, village: Village): GameState =>
  state.island ? { ...state, island: { ...state.island, village } } : state

/** The village has all it needs, and the captain's name carries far enough. */
export const canFoundTown = ({ island, career }: GameState): boolean =>
  island?.village !== undefined &&
  !island.village.town &&
  areGoalsMet(island.village) &&
  levelOf(career) >= TOWN_LEVEL

export const foundTown = (state: GameState): GameState => {
  const village = villageHere(state)
  if (!village || !canFoundTown(state)) return state
  return withVillage(
    { ...state, career: gainXp(state.career, TOWN_FOUNDING_XP) },
    { ...village, town: createTown(state.day, village.boat?.choice) },
  )
}

/** The small town has all it needs, and half the sea has heard of its captain. */
export const canFoundPort = ({ island, career }: GameState): boolean =>
  island?.village?.town !== undefined &&
  !island.village.town.port &&
  areGoalsMet(island.village) &&
  levelOf(career) >= FREE_PORT_LEVEL

export const foundPort = (state: GameState): GameState => {
  const village = villageHere(state)
  if (!village?.town || !canFoundPort(state)) return state
  const town = { ...village.town, port: createFreePort(state.day) }
  return withVillage(
    { ...state, career: gainXp(state.career, FREE_PORT_FOUNDING_XP) },
    { ...village, town },
  )
}

/** The port has all it needs, and there is no sea where its captain is not known. */
export const canFoundCity = ({ island, career }: GameState): boolean =>
  island?.village?.town?.port !== undefined &&
  !island.village.town.port.city &&
  areGoalsMet(island.village) &&
  levelOf(career) >= FREE_CITY_LEVEL

export const foundCity = (state: GameState): GameState => {
  const village = villageHere(state)
  if (!village || !canFoundCity(state)) return state
  return withVillage(
    { ...state, career: gainXp(state.career, FREE_CITY_FOUNDING_XP) },
    withCity(village, createFreeCity(state.day)),
  )
}

const settlersSize = ({ town }: Village) => {
  if (town?.port) return town.port.city ? FREE_CITY_SETTLERS_SIZE : FREE_PORT_SETTLERS_SIZE
  return town && TOWN_SETTLERS_SIZE
}

/** People in this tavern who would come to the island: only once the village can house them. */
export const settlersHere = (state: GameState): Settlers | undefined => {
  const portId = dockedPort(state)
  const village = state.island?.village
  if (!portId || !village) return undefined
  const group = settlersIn(portId, state.day, settlersSize(village))
  if (!group || village.met.includes(group.id)) return undefined
  const room = homesFree(village) - settlerCount(state.player.settlers)
  return room > 0 ? { ...group, count: Math.min(group.count, room) } : undefined
}

export const boardSettlers = (state: GameState): GameState => {
  const group = settlersHere(state)
  const village = state.island?.village
  if (!group || !village || group.count > freeHoldSpace(state.player)) return state
  const player = {
    ...state.player,
    settlers: [...(state.player.settlers ?? []), group],
  }
  const portId = dockedPort(state)
  const told = portId
    ? withClueLeft(village, { day: state.day, kind: 'settlers', portId })
    : village
  return withVillage({ ...state, player }, { ...told, met: [...village.met, group.id] })
}

/** What the people ask for, while the captain can hand it over. */
export const requestHere = (state: GameState): Request | undefined => {
  const village = state.island?.village
  return village && requestNow(village, state.day)
}

export const meetRequest = (state: GameState): GameState => {
  const village = villageHere(state)
  const request = requestHere(state)
  if (!village || !request) return state
  if (state.player.cargo[request.goodId].quantity < request.units) return state
  return withVillage(
    {
      ...withoutGoods(state, request.goodId, request.units),
      career: gainXp(state.career, REQUEST_XP),
    },
    { ...village, requests: [...village.requests, state.day] },
  )
}

/** Units the village market would take of what is aboard. */
export const toSellInVillage = (state: GameState, goodId: MarketGoodId): number => {
  const village = state.island?.village
  return village ? Math.min(state.player.cargo[goodId].quantity, stallRoom(village, goodId)) : 0
}

export const hasBuilding = (state: GameState, id: BuildingId): boolean =>
  state.island !== undefined && isBuilt(state.island, id)

export const sellInVillage = (state: GameState, goodId: MarketGoodId): GameState => {
  const village = villageHere(state)
  const units = toSellInVillage(state, goodId)
  if (!village || !hasBuilding(state, 'market') || units <= 0) return state
  const total = units * villagePrice(goodId)
  const profit = total - units * state.player.cargo[goodId].averageCost
  const sold = withoutGoods(state, goodId, units)
  return withVillage(
    {
      ...sold,
      player: { ...sold.player, gold: sold.player.gold + total },
      career: gainXp(state.career, profitXp(profit)),
      deeds: noteSold(state.deeds, goodId, profit),
    },
    {
      ...village,
      stalls: {
        ...village.stalls,
        [goodId]: (village.stalls[goodId] ?? 0) + units,
      },
    },
  )
}

/** Dried fish the captain can buy now: what there is, room for it and gold. */
export const catchToBuy = (state: GameState): number => {
  const village = state.island?.village
  return village
    ? Math.max(
        0,
        Math.min(
          Math.floor(village.catch),
          freeHoldSpace(state.player),
          Math.floor(state.player.gold / CATCH_PRICE),
        ),
      )
    : 0
}

const withFish = (state: GameState, units: number, cost: number): GameState => {
  const { player } = state
  const cargo = {
    ...player.cargo,
    fish: addToLot(player.cargo.fish, units, cost),
  }
  return { ...state, player: { ...player, gold: player.gold - cost, cargo } }
}

export const buyCatch = (state: GameState): GameState => {
  const village = villageHere(state)
  const units = catchToBuy(state)
  if (!village || !hasBuilding(state, 'market') || units === 0) return state
  return withVillage(withFish(state, units, units * CATCH_PRICE), {
    ...village,
    catch: village.catch - units,
  })
}

/** Sailors the captain can sign on in the village tavern: willing, berthed and paid for. */
export const sailorsToSign = (state: GameState): number => {
  const village = state.island?.village
  if (!village) return 0
  const berths = SHIP_TYPES[state.ship.type].crew.max - state.crew.sailors
  return Math.max(
    0,
    Math.min(
      villageSailors(village, state.day),
      berths,
      Math.floor(state.player.gold / SAILOR_HIRE_PRICE),
    ),
  )
}

export const signSailors = (state: GameState): GameState => {
  const village = villageHere(state)
  const count = sailorsToSign(state)
  if (!village || !hasBuilding(state, 'tavern') || count === 0) return state
  const { crew, player, ship } = state
  const manned = withDrill(crew, crew.sailors + count, crew.sailors, crew.drill)
  const isSameCrowd = villageSailors(village, state.day) < TAVERN_SAILORS
  const hired =
    isSameCrowd && village.hired
      ? { ...village.hired, sailors: village.hired.sailors + count }
      : { day: state.day, sailors: count }
  return withVillage(
    {
      ...state,
      crew: manned,
      player: { ...player, gold: player.gold - count * SAILOR_HIRE_PRICE },
      shipSpeed: skilledSpeed(state.career, manned, ship.type),
    },
    { ...village, hired },
  )
}

/** Barrels of food the tavern's cellar can put aboard now. */
export const barrelsToLoad = ({ stores, ship, player }: GameState): number =>
  Math.min(barrelsToTopUp(stores, ship.type), Math.floor(player.gold / BARREL_PRICE))

export const loadBarrels = (state: GameState): GameState => {
  const barrels = barrelsToLoad(state)
  if (!villageHere(state) || !hasBuilding(state, 'tavern') || barrels <= 0) return state
  const { player, stores } = state
  return {
    ...state,
    player: { ...player, gold: player.gold - barrels * BARREL_PRICE },
    stores: {
      ...stores,
      provisions: stores.provisions + barrels * RATIONS_PER_BARREL,
    },
  }
}

export type HullWork = { points: number; wood: number }

/** What the workshop can mend with the wood aboard: the whole hull, or as much as the wood allows. */
export const hullWork = ({ ship, player }: GameState): HullWork => {
  const missing = SHIP_TYPES[ship.type].hull - ship.hull
  const aboard = player.cargo.wood.quantity
  const wood = woodForHull(ship, missing)
  if (missing <= 0 || aboard === 0) return { points: 0, wood: 0 }
  return wood <= aboard
    ? { points: missing, wood }
    : { points: Math.floor((missing * aboard) / wood), wood: aboard }
}

export const mendHull = (state: GameState): GameState => {
  const { points, wood } = hullWork(state)
  if (!villageHere(state) || !hasBuilding(state, 'workshop') || points <= 0) return state
  const { ship } = state
  return {
    ...withoutGoods(state, 'wood', wood),
    ship: { ...ship, hull: ship.hull + points },
  }
}

/** Chests of medicine the hospital can sell now: what the store room holds and the purse pays for. */
export const chestsFromHospital = ({ player, stores, ship }: GameState): number =>
  affordableChests(player.gold, stores, ship.type)

export const buyHospitalChests = (state: GameState): GameState => {
  if (!villageHere(state) || !hasBuilding(state, 'hospital')) return state
  const { player, stores, ship } = state
  const result = buyMedicine(player, stores, ship.type, chestsFromHospital(state))
  return result.ok ? { ...state, player: result.player, stores: result.stores } : state
}

/** Puts money in the island's own bank, or draws it when the amount is negative. */
export const moveSavings = (state: GameState, amount: number): GameState => {
  if (!villageHere(state) || !hasBuilding(state, 'bank')) return state
  const result = moveHome(state.bank, state.player, amount)
  return result.ok ? { ...state, bank: result.bank, player: result.player } : state
}

export type YardWork = { points: number; cost: number }

/** What the island's yard asks of the usual price: less with the old dock's draughts to go by. */
export const yardShare = ({ island }: GameState): number =>
  island?.village && hasFind(island.village, 'dock') ? DRAUGHT_REPAIR_SHARE : TOWN_REPAIR_SHARE

const yardRepair = (state: GameState) =>
  repairShip(state.player, state.ship, repairFactorOf(state.career) * yardShare(state))

/** What the town's shipyard would mend for gold: the whole hull, or as much as the purse allows. */
export const yardWork = (state: GameState): YardWork => {
  const result = yardRepair(state)
  return result.ok ? { points: result.points, cost: result.cost } : { points: 0, cost: 0 }
}

export const repairInTown = (state: GameState): GameState => {
  if (!villageHere(state) || !hasBuilding(state, 'shipyard')) return state
  const result = yardRepair(state)
  return result.ok ? { ...state, player: result.player, ship: result.ship } : state
}

/** Whether the strangers' boat waits for the captain's word. */
export const isBoatHere = (state: GameState): boolean => {
  const village = state.island?.village
  return village !== undefined && isBoatWaiting(village, state.day)
}

export const decideBoat = (state: GameState, choice: BoatChoice): GameState => {
  const village = villageHere(state)
  if (!village || !isBoatHere(state)) return state
  if (choice === 'silver' && state.player.gold < BOAT_SILVER) return state
  const { player } = state
  // In a town the secret suffers at once; a village hands its choice over when it grows.
  const secrecy = secrecyOf(village)
  const hidden = secrecy
    ? withSecrecy(
        village,
        withChange(secrecy, { day: state.day, reason: 'boat', change: -BOAT_LOSS[choice] }),
      )
    : village
  return withVillage(
    {
      ...state,
      career: gainXp(state.career, BOAT_XP),
      ...(choice === 'silver' && {
        player: { ...player, gold: player.gold - BOAT_SILVER },
      }),
    },
    {
      ...hidden,
      boat: { day: state.day, choice },
      people: village.people + (choice === 'stay' ? BOAT_CREW : 0),
      catch: village.catch + (choice === 'oath' ? BOAT_FISH : 0),
    },
  )
}
