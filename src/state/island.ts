import type { GoodId } from '../data/goods.ts'
import { BUILDING_XP, LANDING_XP, WINTER_XP, WRECK_WOOD, type BuildingId } from '../data/island.ts'
import type { GeoPoint } from '../data/map.ts'
import { FREE_CITY_FOUNDING_XP } from '../data/freeCity.ts'
import { FREE_PORT_FOUNDING_XP } from '../data/freePort.ts'
import { TOWN_FOUNDING_XP } from '../data/town.ts'
import { BOAT_XP, FOUNDING_XP, REQUEST_XP, SETTLER_XP } from '../data/village.ts'
import { gainXp } from '../engine/career.ts'
import { SETTLERS_LOSS } from '../data/secrecy.ts'
import { withChange } from '../engine/secrecy.ts'
import { endingOf, secrecyOf, withEnding, withSecrecy } from '../engine/village.ts'
import { recoverAll } from '../engine/crew.ts'
import {
  createIsland,
  giveToSite,
  grainWanted,
  isBuilt,
  isOffIsland,
  isWinterLetterDue,
  lacking,
  newsOf,
  type Island,
  type IslandEvent,
} from '../engine/island.ts'
import { settlerCount } from '../engine/settlers.ts'
import { addToLot, freeHoldSpace, removeFromLot } from '../engine/trade.ts'
import { isSaldanaLetterDue, withLetterRead } from './saldana.ts'
import { canFoundCity, canFoundPort, canFoundTown, canFoundVillage } from './village.ts'
import { dockedPort, shipPosition, skilledSpeed, type GameState } from './game.ts'

/** The island as the player deals with it: the landing, the goods brought, the letters. */

/** Whether the ship lies, or at `at` under way passes, close enough to land. */
export const canLandOnIsland = (state: GameState, at: GeoPoint = shipPosition(state)): boolean =>
  state.island !== undefined &&
  state.location.kind === 'sea' &&
  !state.encounter &&
  !state.chase &&
  !state.voyage?.drifting &&
  isOffIsland(at)

const xpOf = (event: IslandEvent): number => {
  switch (event.kind) {
    case 'landing':
      return LANDING_XP
    case 'built':
      return BUILDING_XP
    case 'winter':
      return event.isGood ? WINTER_XP.good : WINTER_XP.hungry
    case 'founding':
      return FOUNDING_XP
    case 'town':
      return TOWN_FOUNDING_XP
    case 'port':
      return FREE_PORT_FOUNDING_XP
    case 'city':
      return FREE_CITY_FOUNDING_XP
    case 'request':
      return REQUEST_XP
    case 'boat':
      return BOAT_XP
    case 'settlers':
      return event.count * SETTLER_XP
    case 'merchant':
    case 'newcomers':
    case 'dues':
    case 'lamp':
    case 'kruk':
    case 'answer':
    case 'held':
    case 'raid':
    case 'pieter':
    case 'trace':
    case 'deal':
    case 'cleared':
    case 'find':
    case 'page':
    case 'seal':
    case 'bell':
    case 'fallen':
    case 'dawn':
    case 'ending':
    case 'purse':
      return 0
  }
}

/** Fresh water and a night ashore: the sick get up and the voyage counts from here. */
const refreshed = (state: GameState): GameState => {
  const crew = recoverAll(state.crew)
  return {
    ...state,
    crew,
    daysAtSea: 0,
    shipSpeed: skilledSpeed(state.career, crew, state.ship.type),
  }
}

/** Everyone who came to live here finds a hearth. */
const withSettlersAshore = (state: GameState): GameState => {
  const { island, player } = state
  const groups = player.settlers?.length ?? 0
  const count = settlerCount(player.settlers)
  if (!island?.village || count === 0) return state
  const { settlers: _ashore, ...rest } = player
  const grown = { ...island.village, people: island.village.people + count }
  const secrecy = secrecyOf(grown)
  const village = secrecy
    ? withSecrecy(
        grown,
        withChange(secrecy, {
          day: state.day,
          reason: 'settlers',
          change: -SETTLERS_LOSS * groups,
        }),
      )
    : grown
  return { ...state, player: rest, island: { ...island, village } }
}

/** The newcomers have been told of, and are neighbours like all the rest. */
const withNewcomersTold = (island: Island): Island => {
  const { village } = island
  if (!village?.town?.newcomers) return island
  const { newcomers: _told, ...town } = village.town
  return { ...island, village: { ...village, town } }
}

/** The mooring fees kept for the captain are handed over. */
const withDuesPaid = (state: GameState): GameState => {
  const { island, player } = state
  const port = island?.village?.town?.port
  if (!island?.village?.town || !port?.dues) return state
  const { dues, ...rest } = port
  const town = { ...island.village.town, port: rest }
  return {
    ...state,
    player: { ...player, gold: player.gold + dues },
    island: { ...island, village: { ...island.village, town } },
  }
}

/** What the city has put by for the captain since its story ended. */
const withPursePaid = (state: GameState): GameState => {
  const village = state.island?.village
  const ending = village && endingOf(village)
  if (!state.island || !village || !ending?.purse) return state
  const { purse, ...rest } = ending
  return {
    ...state,
    player: { ...state.player, gold: state.player.gold + purse },
    island: { ...state.island, village: withEnding(village, rest) },
  }
}

/** The captain goes ashore, hears the news, and is thanked for it. The ship must lie at anchor. */
export const landOnIsland = (state: GameState): { state: GameState; news: IslandEvent[] } => {
  const { island } = state
  if (!island || state.voyage || !canLandOnIsland(state)) return { state, news: [] }
  const isFirst = island.landedOn === undefined
  const landed: Island = {
    ...withNewcomersTold(island),
    landedOn: island.landedOn ?? state.day,
    visitedOn: state.day,
  }
  const arrived = settlerCount(state.player.settlers)
  const news: IslandEvent[] = [
    ...(isFirst ? [{ kind: 'landing', day: state.day } as const] : newsOf(island)),
    ...(arrived > 0 ? [{ kind: 'settlers', day: state.day, count: arrived } as const] : []),
  ]
  const career = gainXp(
    state.career,
    news.reduce((sum, event) => sum + xpOf(event), 0),
  )
  const ashore = withPursePaid(
    withDuesPaid(withSettlersAshore({ ...state, career, island: landed })),
  )
  return { state: isBuilt(landed, 'well') ? refreshed(ashore) : ashore, news }
}

/** The hold without so many units of a good. */
export const withoutGoods = (state: GameState, goodId: GoodId, units: number): GameState => {
  const { player } = state
  const cargo = { ...player.cargo, [goodId]: removeFromLot(player.cargo[goodId], units) }
  return { ...state, player: { ...player, cargo } }
}

/** Grain the captain can hand over now: what is aboard, as far as there is room for it. */
export const grainToGive = (state: GameState): number =>
  state.island ? Math.min(grainWanted(state.island), state.player.cargo.grain.quantity) : 0

export const giveGrain = (state: GameState): GameState => {
  const units = grainToGive(state)
  if (!state.island || !canLandOnIsland(state) || units === 0) return state
  return {
    ...withoutGoods(state, 'grain', units),
    island: { ...state.island, grain: state.island.grain + units },
  }
}

/** Goods aboard that this building still lacks. */
export const goodsToGive = (
  state: GameState,
  id: BuildingId,
): { goodId: GoodId; units: number }[] =>
  state.island && !isBuilt(state.island, id)
    ? lacking(state.island, id)
        .map(({ goodId, units }) => ({
          goodId,
          units: Math.min(units, state.player.cargo[goodId].quantity),
        }))
        .filter(({ units }) => units > 0)
    : []

/** Hands over everything aboard that the building lacks. */
export const giveToBuilding = (state: GameState, id: BuildingId): GameState => {
  if (!canLandOnIsland(state)) return state
  return goodsToGive(state, id).reduce<GameState>(
    (now, { goodId, units }) =>
      now.island
        ? {
            ...withoutGoods(now, goodId, units),
            island: giveToSite(now.island, id, goodId, units),
          }
        : now,
    state,
  )
}

/** Takes the sound planks of the wreck aboard, if the hold has room for them all. */
export const takeWreckWood = (state: GameState): GameState => {
  const { island, player } = state
  if (!island || island.wreckTaken || !canLandOnIsland(state)) return state
  if (freeHoldSpace(player) < WRECK_WOOD) return state
  const cargo = { ...player.cargo, wood: addToLot(player.cargo.wood, WRECK_WOOD, 0) }
  return { ...state, player: { ...player, cargo }, island: { ...island, wreckTaken: true } }
}

export type IslandLetter = 'summons' | 'winter' | 'name' | 'town' | 'port' | 'city' | 'saldana'

/** A letter waiting in this port: from people the captain has never heard of, or from the camp in winter. */
export const letterHere = (state: GameState): IslandLetter | undefined => {
  // The island's story belongs to the captain's own voyage, not to a race.
  if (!dockedPort(state) || state.regatta) return undefined
  if (!state.island) return 'summons'
  if (isWinterLetterDue(state.island, state.day)) return 'winter'
  if (canFoundVillage(state) && !state.island.nameLetterRead) return 'name'
  if (canFoundTown(state) && !state.island.townLetterRead) return 'town'
  if (canFoundPort(state) && !state.island.portLetterRead) return 'port'
  if (canFoundCity(state) && !state.island.cityLetterRead) return 'city'
  return isSaldanaLetterDue(state) ? 'saldana' : undefined
}

/** The letter is read: the first one puts the island on the captain's chart. */
export const readLetter = (state: GameState): GameState => {
  const letter = letterHere(state)
  if (!letter) return state
  if (letter === 'saldana') return withLetterRead(state)
  const island = state.island ?? createIsland()
  return {
    ...state,
    island: {
      ...island,
      ...(letter === 'winter' && { letterRead: true }),
      ...(letter === 'name' && { nameLetterRead: true }),
      ...(letter === 'town' && { townLetterRead: true }),
      ...(letter === 'port' && { portLetterRead: true }),
      ...(letter === 'city' && { cityLetterRead: true }),
    },
  }
}
