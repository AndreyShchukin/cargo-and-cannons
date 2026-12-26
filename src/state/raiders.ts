import { PIETER_BRANDY } from '../data/raiders.ts'
import { REQUEST_XP } from '../data/village.ts'
import type { Encounter } from '../engine/battle.ts'
import { gainXp } from '../engine/career.ts'
import {
  isHarbourGiven,
  isPeaceBought,
  krukEscorts,
  plunderPrice,
  tributePrice,
  withAnswer,
  type KrukAnswer,
  type Raiders,
} from '../engine/raiders.ts'
import { addToLot, freeHoldSpace } from '../engine/trade.ts'
import { raidersOf, withRaiders } from '../engine/village.ts'
import { endingNow, type GameState } from './game.ts'
import { withoutGoods } from './island.ts'
import type { Offer } from './secrecy.ts'
import { hasBuilding, villageHere, withVillage } from './village.ts'

/** Kruk and Crooked Pieter as the player deals with them, on the island. */

export const raidersNow = ({ island }: GameState): Raiders | undefined =>
  island?.village && raidersOf(island.village)

/** What the captain can tell Kruk today: whatever is not so already. */
export const answersNow = (state: GameState): KrukAnswer[] => {
  const raiders = raidersNow(state)
  if (raiders?.cameOn === undefined) return []
  // Whatever was agreed when the city's story ended holds; only a free city still bargains.
  const ending = endingNow(state)?.kind
  if (ending !== undefined && ending !== 'free') return []
  if (isHarbourGiven(raiders)) return ['refused']
  if (isPeaceBought(raiders, state.day)) return ['harbour']
  const canFight = raiders.isWaiting || raiders.raidOn !== undefined
  return ['harbour', 'tribute', ...(canFight ? (['refused'] as const) : [])]
}

/** Gives Kruk his answer. A refusal means a battle in the harbour, which can still be called off. */
export const answerKruk = (state: GameState, choice: KrukAnswer): GameState => {
  const village = villageHere(state)
  const raiders = raidersNow(state)
  if (!village || !raiders || !answersNow(state).includes(choice)) return state
  if (choice === 'refused') {
    const escorts = krukEscorts(raiders, state.day)
    const encounter: Encounter = {
      foe: 'widows-lot',
      harbour: true,
      ...(escorts.length > 0 && { escorts }),
    }
    return { ...state, encounter }
  }
  const price = choice === 'tribute' ? tributePrice(raiders) : 0
  const { player } = state
  if (player.gold < price) return state
  return withVillage(
    { ...state, player: { ...player, gold: player.gold - price } },
    withRaiders(village, withAnswer(raiders, choice, state.day)),
  )
}

/** Pieter sits in the town's tavern until his debt is paid or he has gone. */
export const isPieterAsking = (state: GameState): boolean => {
  const raiders = raidersNow(state)
  return raiders !== undefined && raiders.pieter === undefined && hasBuilding(state, 'tavern')
}

export const canPayPieter = (state: GameState): boolean =>
  isPieterAsking(state) && state.player.cargo.brandy.quantity >= PIETER_BRANDY

export const payPieter = (state: GameState): GameState => {
  const village = villageHere(state)
  const raiders = raidersNow(state)
  if (!village || !raiders || !canPayPieter(state)) return state
  return withVillage(
    {
      ...withoutGoods(state, 'brandy', PIETER_BRANDY),
      career: gainXp(state.career, REQUEST_XP),
    },
    withRaiders(village, { ...raiders, pieter: { state: 'repaid', day: state.day } }),
  )
}

/** The plunder on sale, and how much of it the captain can take now. */
export const plunderOffer = (state: GameState): Offer | undefined => {
  const plunder = raidersNow(state)?.plunder
  if (!plunder) return undefined
  const price = plunderPrice(plunder)
  const { player } = state
  const canBuy = Math.max(
    0,
    Math.min(plunder.units, freeHoldSpace(player), Math.floor(player.gold / price)),
  )
  return { ...plunder, price, canBuy }
}

export const buyPlunder = (state: GameState): GameState => {
  const village = villageHere(state)
  const raiders = raidersNow(state)
  const offer = plunderOffer(state)
  if (!village || !raiders?.plunder || !offer || offer.canBuy === 0) return state
  const { goodId, canBuy, price, units } = offer
  const { player } = state
  const cost = canBuy * price
  const cargo = { ...player.cargo, [goodId]: addToLot(player.cargo[goodId], canBuy, cost) }
  return withVillage(
    { ...state, player: { ...player, gold: player.gold - cost, cargo } },
    withRaiders(village, {
      ...raiders,
      plunder: { ...raiders.plunder, units: units - canBuy },
    }),
  )
}
