import { CITY_ALLIES } from '../data/bellNight.ts'
import {
  DEALER_PRICE_SHARE,
  GOVERNOR_GOLD,
  TOWER_ENDING_IDS,
  type EndingId,
  type TowerEndingId,
} from '../data/endings.ts'
import { GOOD_IDS, GOODS, type GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import { gainXp, profitXp } from '../engine/career.ts'
import { convoysOf, withGivenShip } from '../engine/convoys.ts'
import { noteSold } from '../engine/deeds.ts'
import { dealerGold, reputationAfter, withDealt } from '../engine/endings.ts'
import { isHarbourGiven } from '../engine/raiders.ts'
import { settleCity, withEnding } from '../engine/village.ts'
import { nightNow } from './bellNight.ts'
import { cityNow } from './freeCity.ts'
import { endingNow, fleetLimitOf, type GameState } from './game.ts'
import { withoutGoods } from './island.ts'
import { raidersNow } from './raiders.ts'
import { villageHere, withVillage } from './village.ts'

/** The end of the city's story as the captain chooses it, and what can be done after it. */

/** The night is behind, and no flag has been raised for good yet. */
export const canRaiseFlag = (state: GameState): boolean => {
  const city = cityNow(state)
  return city?.held !== undefined && !city.ending
}

/** Whether this flag lies on the tower: the black one only if Kruk was given the harbour. */
export const isFlagThere = (state: GameState, kind: TowerEndingId): boolean => {
  const raiders = raidersNow(state)
  return kind !== 'pirate' || (raiders !== undefined && isHarbourGiven(raiders))
}

export const towerFlags = (state: GameState): readonly TowerEndingId[] =>
  TOWER_ENDING_IDS.filter((kind) => isFlagThere(state, kind))

/** The story ends here, once and for all; the sea stays as wide as it was. */
const endWith = (state: GameState, kind: EndingId): GameState => {
  const village = villageHere(state)
  if (!village) return state
  return withVillage(
    { ...state, reputation: reputationAfter(state.reputation, kind) },
    settleCity(village, kind, state.day),
  )
}

export const raiseFlag = (state: GameState, kind: TowerEndingId): GameState =>
  canRaiseFlag(state) && isFlagThere(state, kind) ? endWith(state, kind) : state

/** The letter lies on the table and has not been burnt: it can still be signed. */
export const canSignLetter = (state: GameState): boolean => {
  const night = nightNow(state)
  return night !== undefined && !night.isRefused
}

/** The captain signs the king's letter: a governor from this evening on, and the squadron comes as guests. */
export const signKingsLetter = (state: GameState): GameState => {
  if (!canSignLetter(state) || !villageHere(state)) return state
  const { player } = state
  return endWith({ ...state, player: { ...player, gold: player.gold + GOVERNOR_GOLD } }, 'governor')
}

/** Where Tome brings his ship for the captain to find her a crew. */
export const TOME_SHIP_PORT: PortId = 'madeira'

const TOME_SHIP = CITY_ALLIES[0]

/** Whether the ship that guarded the harbour is the captain's for the asking. */
export const isTomeShipOffered = (state: GameState): boolean => {
  const ending = endingNow(state)
  return ending?.kind === 'free' && ending.shipOn === undefined
}

/** The fleet has room for one more ship. */
export const hasFleetRoom = (state: GameState): boolean =>
  convoysOf(state.convoys).length < fleetLimitOf(state)

export const takeTomeShip = (state: GameState): GameState => {
  const village = villageHere(state)
  const ending = endingNow(state)
  if (!village || !ending || !TOME_SHIP || !isTomeShipOffered(state) || !hasFleetRoom(state))
    return state
  const { type, cannons } = TOME_SHIP
  return {
    ...withVillage(state, withEnding(village, { ...ending, shipOn: state.day })),
    convoys: withGivenShip(state.convoys, {
      type,
      cannons,
      name: 'Сорок вогнищ',
      portId: TOME_SHIP_PORT,
      day: state.day,
    }),
  }
}

/** One lot in the hold as the pirates' dealer sees it: his price, and how much he can pay for today. */
export type DealerLot = { goodId: GoodId; aboard: number; price: number; units: number }

export const dealerPrice = (goodId: GoodId): number =>
  Math.round(GOODS[goodId].basePrice * DEALER_PRICE_SHARE)

/** Gold the dealer has left this month; undefined where there is no dealer. */
export const dealerPurse = (state: GameState): number | undefined => {
  const ending = endingNow(state)
  return ending?.kind === 'pirate' ? dealerGold(ending, state.day) : undefined
}

/** Everything in the hold: the dealer asks where none of it comes from. */
export const dealerLots = (state: GameState): DealerLot[] => {
  const purse = dealerPurse(state) ?? 0
  return GOOD_IDS.flatMap((goodId) => {
    const aboard = state.player.cargo[goodId].quantity
    const price = dealerPrice(goodId)
    return aboard > 0
      ? [{ goodId, aboard, price, units: Math.min(aboard, Math.floor(purse / price)) }]
      : []
  })
}

export const sellToDealer = (state: GameState, goodId: GoodId): GameState => {
  const village = villageHere(state)
  const ending = endingNow(state)
  const lot = dealerLots(state).find((each) => each.goodId === goodId)
  if (!village || !ending || !lot || lot.units <= 0) return state
  const total = lot.units * lot.price
  const profit = total - lot.units * state.player.cargo[goodId].averageCost
  const sold = withoutGoods(state, goodId, lot.units)
  return withVillage(
    {
      ...sold,
      player: { ...sold.player, gold: sold.player.gold + total },
      career: gainXp(state.career, profitXp(profit)),
      deeds: noteSold(state.deeds, goodId, profit),
    },
    withEnding(village, withDealt(ending, total, state.day)),
  )
}
