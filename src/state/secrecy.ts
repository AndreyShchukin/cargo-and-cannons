import { FULL_SECRECY, RUMOUR_PRICE } from '../data/secrecy.ts'
import type { PortId } from '../data/ports.ts'
import {
  daysToRumour,
  merchantPrice,
  merchantsOf,
  withRumour,
  type Berth,
  type Lamp,
  type Merchant,
  type Secrecy,
} from '../engine/secrecy.ts'
import { addToLot, freeHoldSpace } from '../engine/trade.ts'
import { secrecyOf, withSecrecy } from '../engine/village.ts'
import { dockedPort, endingNow, type GameState } from './game.ts'
import { hasBuilding, villageHere, withVillage } from './village.ts'

/** The town's secret as the player deals with it: the lamp, the false tales and the foreign merchant. */

export const secrecyNow = ({ island }: GameState): Secrecy | undefined =>
  island?.village && secrecyOf(island.village)

/** Yusuf and Ilse wait for the captain's word about the finished lighthouse. */
export const isLampUndecided = (state: GameState): boolean =>
  hasBuilding(state, 'lighthouse') && secrecyNow(state)?.lamp === undefined

/** A city that has vanished lights nothing for anybody. */
export const isLampOutForGood = (state: GameState): boolean => endingNow(state)?.kind === 'ghost'

/** Lights the lamp or puts it out: on the island, and as often as the captain likes. */
export const decideLamp = (state: GameState, lamp: Lamp): GameState => {
  const village = villageHere(state)
  const secrecy = secrecyNow(state)
  if (!village || !secrecy || !hasBuilding(state, 'lighthouse')) return state
  if (secrecy.lamp?.state === lamp || isLampOutForGood(state)) return state
  return withVillage(
    state,
    withSecrecy(village, { ...secrecy, lamp: { state: lamp, since: state.day } }),
  )
}

export type TaleBar = 'too-soon' | 'no-gold' | 'legend'

/** What keeps the captain from telling a false tale here, if anything. */
export const taleBar = (state: GameState): TaleBar | undefined => {
  const secrecy = secrecyNow(state)
  if (!secrecy || secrecy.isOver || secrecy.level >= FULL_SECRECY) return 'legend'
  if (daysToRumour(secrecy, state.day) > 0) return 'too-soon'
  return state.player.gold < RUMOUR_PRICE ? 'no-gold' : undefined
}

/** Buys the tavern a round and sends the curious to the wrong end of the sea. */
export const tellTale = (state: GameState): GameState => {
  const portId: PortId | undefined = dockedPort(state)
  const village = state.island?.village
  const secrecy = secrecyNow(state)
  if (!portId || !village || !secrecy || taleBar(state)) return state
  const { player } = state
  return withVillage(
    { ...state, player: { ...player, gold: player.gold - RUMOUR_PRICE } },
    withSecrecy(village, withRumour(secrecy, state.day, portId)),
  )
}

export type Offer = Merchant & { price: number; canBuy: number }

export type BerthOffer = Offer & { berth: Berth }

/** What the foreign merchants at the quay offer, and how much of it the captain can take now. */
export const merchantOffers = (state: GameState): BerthOffer[] => {
  const secrecy = secrecyNow(state)
  if (!secrecy) return []
  const { player } = state
  return merchantsOf(secrecy).map(({ berth, merchant }) => {
    const price = merchantPrice(merchant)
    const canBuy = Math.max(
      0,
      Math.min(merchant.units, freeHoldSpace(player), Math.floor(player.gold / price)),
    )
    return { ...merchant, berth, price, canBuy }
  })
}

export const buyFromMerchant = (state: GameState, berth: Berth = 'merchant'): GameState => {
  const village = villageHere(state)
  const secrecy = secrecyNow(state)
  const merchant = secrecy?.[berth]
  const offer = merchantOffers(state).find((each) => each.berth === berth)
  if (!village || !secrecy || !merchant || !offer || offer.canBuy === 0) return state
  const { goodId, canBuy, price } = offer
  const { player } = state
  const cost = canBuy * price
  const cargo = { ...player.cargo, [goodId]: addToLot(player.cargo[goodId], canBuy, cost) }
  return withVillage(
    { ...state, player: { ...player, gold: player.gold - cost, cargo } },
    withSecrecy(village, {
      ...secrecy,
      [berth]: { ...merchant, units: merchant.units - canBuy },
    }),
  )
}
