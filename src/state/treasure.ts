import type { GeoPoint } from '../data/map.ts'
import type { RelicId } from '../data/relics.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { LAYERS, TREASURE_XP, type PartyId } from '../data/treasure.ts'
import type { Spoils } from '../engine/battle.ts'
import { stowSpoils } from '../engine/battle.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import { relicPrice } from '../engine/relics.ts'
import { freeHoldSpace } from '../engine/trade.ts'
import {
  digLayer,
  findMap,
  isAtSite,
  isDigOver,
  NO_WONDERS,
  pilotOffer,
  wonderSeed,
  type Dig,
  type PilotOffer,
} from '../engine/treasure.ts'
import {
  dockedPort,
  eatAtSea,
  passDay,
  prowessHere,
  shipPosition,
  skilledSpeed,
  takeSpoils,
  type AtSeaError,
  type DayOutcome,
  type GameState,
} from './game.ts'

/** The treasure hunt as the player plays it: the pilot's help, the landing, the digging, the haul home. */

/** What the old pilot offers in this port's tavern today, if he is there at all. */
export const pilotHere = (state: GameState): PilotOffer | undefined => {
  const portId = dockedPort(state)
  return (
    portId &&
    pilotOffer(state.wonders ?? NO_WONDERS, {
      portId,
      day: state.day,
      level: levelOf(state.career),
    })
  )
}

export type PilotError = 'no-pilot' | 'not-enough-gold'

/** Buys the pilot's map, or his word about the one in hand. */
export const payPilotHere = (
  state: GameState,
): { ok: true; state: GameState } | { ok: false; error: PilotError | AtSeaError } => {
  if (!dockedPort(state)) return { ok: false, error: 'at-sea' }
  const offer = pilotHere(state)
  if (!offer) return { ok: false, error: 'no-pilot' }
  if (state.player.gold < offer.price) return { ok: false, error: 'not-enough-gold' }
  const wonders = state.wonders ?? NO_WONDERS
  const map = wonders.map
    ? { ...wonders.map, hinted: true as const }
    : findMap(shipPosition(state), wonderSeed(state.rngState, state.day), 'pilot')
  if (!map) return { ok: false, error: 'no-pilot' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - offer.price },
      wonders: { seaDays: 0, map },
    },
  }
}

/** Gives the map up for good; the next may come after a quiet while. */
export const dropMap = (state: GameState): GameState =>
  state.wonders?.map && !state.wonders.dig ? { ...state, wonders: NO_WONDERS } : state

/** Whether the ship is off the shore on the map: at `at` under way, or where she lies. */
export const isOffTreasure = (state: GameState, at: GeoPoint = shipPosition(state)): boolean =>
  state.location.kind === 'sea' &&
  state.wonders?.map !== undefined &&
  isAtSite(state.wonders.map, at)

/** Puts a party ashore. The ship must lie at anchor off the spot. */
export const landHere = (state: GameState, party: PartyId): GameState => {
  const { wonders } = state
  if (!wonders?.map || wonders.dig || state.voyage || state.encounter || !isOffTreasure(state))
    return state
  return { ...state, wonders: { ...wonders, dig: { party, days: 0, gold: 0, goods: [] } } }
}

/** Sailors the ship can lose and still be sailed. */
export const spareHands = ({ crew, ship }: GameState): number =>
  Math.max(0, crew.sailors - SHIP_TYPES[ship.type].crew.min)

export type DigDayOutcome = DayOutcome & { starved: number }

/** A day of digging: the world goes on, the crew eats, and the next layer comes up. */
export const digHere = (state: GameState): DigDayOutcome | undefined => {
  const { wonders } = state
  if (!wonders?.map || !wonders.dig || isDigOver(wonders.dig)) return undefined
  const day = eatAtSea(passDay(state))
  const after = day.state
  const dig = digLayer(wonders.map, wonders.dig, {
    level: levelOf(after.career),
    relics: after.career.relics,
    holdSpace: freeHoldSpace(after.player),
    spareHands: spareHands(after),
    boarding: prowessHere(after).boarding,
  })
  const sailors = after.crew.sailors - (dig.ambush?.dead ?? 0)
  const crew = { ...after.crew, sailors }
  return {
    ...day,
    state: {
      ...after,
      crew,
      shipSpeed: skilledSpeed(after.career, crew, after.ship.type),
      daysAtSea: after.daysAtSea + 1,
      wonders: { ...wonders, dig },
    },
  }
}

/** What the party brings back, as spoils. */
const haulOf = (dig: Dig): Spoils => ({
  gold: dig.gold,
  cargoTaken: false,
  ...(dig.goods.length > 0 && { goods: dig.goods }),
})

/** A relic found: it helps the captain from this moment on; a second one is put by for sale. */
export const withRelic = (state: GameState, relic: RelicId): GameState => {
  if (state.career.relics?.includes(relic))
    return { ...state, spareRelics: [...(state.spareRelics ?? []), relic] }
  const career = { ...state.career, relics: [...(state.career.relics ?? []), relic] }
  return { ...state, career, shipSpeed: skilledSpeed(career, state.crew, state.ship.type) }
}

/** Everyone back aboard with what was dug up; what is still in the ground stays there. */
export const boardHere = (state: GameState): GameState => {
  const dig = state.wonders?.dig
  if (!dig) return state
  const spoils = stowSpoils(haulOf(dig), state.player, state.stores, state.ship)
  const career = gainXp(state.career, Math.round((TREASURE_XP * dig.days) / LAYERS.length))
  const laden = {
    ...state,
    ...takeSpoils(state.player, state.stores, state.ship, spoils),
    career,
    wonders: NO_WONDERS,
  }
  return dig.relic ? withRelic(laden, dig.relic) : laden
}

export type RelicSaleError = 'no-spare'

/** Sells a spare relic to this port's antiquary; the one the captain uses is never sold. */
export const sellRelicHere = (
  state: GameState,
  relic: RelicId,
):
  | { ok: true; state: GameState; price: number }
  | { ok: false; error: RelicSaleError | AtSeaError } => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const spares = state.spareRelics ?? []
  const at = spares.indexOf(relic)
  if (at < 0) return { ok: false, error: 'no-spare' }
  const price = relicPrice(relic, portId)
  return {
    ok: true,
    price,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold + price },
      spareRelics: spares.filter((_, i) => i !== at),
    },
  }
}
