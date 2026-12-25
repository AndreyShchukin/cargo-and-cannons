import {
  ACHIEVEMENT_IDS,
  achievement,
  type AchievementId,
  type Reward,
} from '../data/achievements.ts'
import { isPortOpen, PORTS, type PortId } from '../data/ports.ts'
import type { RegionId } from '../data/regions.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { RATIONS_PER_BARREL } from '../data/supplies.ts'
import { loanDue } from '../engine/bank.ts'
import { gainXp, withSkillPoint } from '../engine/career.ts'
import { officersAboard } from '../engine/crew.ts'
import { NO_DEEDS, noted, type Deeds } from '../engine/deeds.ts'
import { workshopLevelOf } from '../engine/production.ts'
import { addToLot, freeHoldSpace } from '../engine/trade.ts'
import { dockedPort, type GameState } from './game.ts'

const deedsOf = (state: GameState): Deeds => state.deeds ?? NO_DEEDS

const portsSeen = (state: GameState, region?: RegionId): number =>
  (state.career.ports ?? []).filter(
    (id: PortId) => isPortOpen(id) && (region === undefined || PORTS[id].region === region),
  ).length

const holdingsOf = (state: GameState) => Object.values(state.estate.holdings ?? {})

/** What the captain would have in hand with every deposit drawn and every loan repaid. */
const ownMoney = ({ player, bank }: GameState): number =>
  bank.contracts.reduce(
    (sum, contract) => sum + (contract.kind === 'deposit' ? contract.principal : 0),
    player.gold + bank.deposit,
  ) - loanDue(bank)

/** Ship types commanded, the one under the captain now included, the hoy he began with not. */
const shipsCommanded = (state: GameState): Deeds['ships'] => {
  const { ships } = deedsOf(state)
  return state.ship.type === 'hoy' ? ships : noted(ships, state.ship.type)
}

const once = (isDone: boolean): number => (isDone ? 1 : 0)

/** How much of each achievement is done, against its goal. */
const MEASURES: Record<AchievementId, (state: GameState) => number> = {
  firstProfit: (state) => once(deedsOf(state).profit > 0),
  tenGoods: (state) => deedsOf(state).goods.length,
  greatSale: (state) => deedsOf(state).bestSale,
  fullHold: (state) => deedsOf(state).fullHolds,
  licence: (state) => once(state.licenceUntil !== undefined),
  greatContracts: (state) => deedsOf(state).contracts,
  hundredThousand: (state) => deedsOf(state).profit,
  everyGood: (state) => deedsOf(state).goods.length,
  million: (state) => deedsOf(state).profit,
  threePorts: (state) => portsSeen(state),
  fairWind: (state) => deedsOf(state).fairWinds,
  atlantic: (state) => portsSeen(state, 'atlantic'),
  allEurope: (state) => portsSeen(state, 'europe'),
  newWorld: (state) => portsSeen(state, 'newWorld'),
  spiceRoute: (state) => portsSeen(state, 'indian'),
  farEast: (state) => portsSeen(state, 'farEast'),
  quarterMillionMiles: (state) => deedsOf(state).miles,
  everyHarbour: (state) => portsSeen(state),
  fullCrew: ({ crew, ship }) => once(crew.sailors >= SHIP_TYPES[ship.type].crew.max),
  newShip: (state) => shipsCommanded(state).length,
  captainsTable: ({ crew }) => officersAboard(crew).length,
  gunDeck: ({ ship }) => ship.cannons,
  allFive: ({ crew }) => officersAboard(crew).length,
  flotilla: ({ convoys }) => convoys?.length ?? 0,
  pennant: ({ convoys }) => convoys?.length ?? 0,
  royalPatent: (state) => once(shipsCommanded(state).includes('galleon')),
  // The hoy every captain begins with is one of the ten.
  tenHelms: (state) => shipsCommanded(state).length + 1,
  warehouse: ({ estate }) => Object.keys(estate.warehouses).length,
  workshop: ({ estate }) => estate.workshops.length,
  house: (state) => holdingsOf(state).reduce((sum, { houses }) => sum + houses, 0),
  patientDepositor: (state) => deedsOf(state).deposits,
  masterOfCraft: ({ estate }) =>
    Math.max(0, ...estate.workshops.map((id) => workshopLevelOf(estate, id))),
  manor: (state) => holdingsOf(state).filter(({ hasManor }) => hasManor).length,
  honestDebtor: (state) => deedsOf(state).loans,
  fiveCrafts: ({ estate }) => estate.workshops.length,
  halfMillion: ownMoney,
}

/** Whole steps made towards the goal, never past it: what the bar shows. */
export const progressOf = (state: GameState, id: AchievementId): number =>
  Math.min(achievement(id).goal, Math.max(0, Math.floor(MEASURES[id](state))))

export const earnedOn = (state: GameState, id: AchievementId): number | undefined =>
  state.deeds?.earned[id]

export const isClaimed = (state: GameState, id: AchievementId): boolean =>
  state.deeds?.claimed.includes(id) ?? false

/** Earned, with the reward still to be taken. */
export const isWaiting = (state: GameState, id: AchievementId): boolean =>
  earnedOn(state, id) !== undefined && !isClaimed(state, id)

export const waitingRewards = (state: GameState): AchievementId[] =>
  ACHIEVEMENT_IDS.filter((id) => isWaiting(state, id))

/**
 * Writes down what the captain has just achieved. Once earned it stays earned,
 * though the money be spent or the ship sold.
 */
export const noteAchievements = (
  before: GameState,
): { state: GameState; earned: AchievementId[] } => {
  const ships = shipsCommanded(before)
  const isNewShip = ships !== deedsOf(before).ships
  const state = isNewShip ? { ...before, deeds: { ...deedsOf(before), ships } } : before
  const earned = ACHIEVEMENT_IDS.filter(
    (id) => earnedOn(state, id) === undefined && progressOf(state, id) >= achievement(id).goal,
  )
  if (earned.length === 0) return { state, earned }
  const deeds = deedsOf(state)
  const today = Object.fromEntries(earned.map((id) => [id, state.day]))
  return {
    state: { ...state, deeds: { ...deeds, earned: { ...deeds.earned, ...today } } },
    earned,
  }
}

/** Why a reward cannot be taken yet: things are handed over only in port, and only into free room. */
export type ClaimBar = { kind: 'at-sea' } | { kind: 'no-hold' | 'no-gun-ports'; short: number }

export const claimBar = (state: GameState, reward: Reward): ClaimBar | undefined => {
  if (reward.kind === 'ducats' || reward.kind === 'xp') return undefined
  if (!dockedPort(state)) return { kind: 'at-sea' }
  if (reward.kind === 'goods') {
    const short = reward.units - freeHoldSpace(state.player)
    return short > 0 ? { kind: 'no-hold', short } : undefined
  }
  if (reward.kind === 'cannons') {
    const short = state.ship.cannons + reward.cannons - SHIP_TYPES[state.ship.type].gunPorts
    return short > 0 ? { kind: 'no-gun-ports', short } : undefined
  }
  // Barrels past the store room stand on deck: a small ship could never take them otherwise.
  return undefined
}

const withReward = (state: GameState, reward: Reward): GameState => {
  const { player, stores, ship, career } = state
  switch (reward.kind) {
    case 'ducats':
      return { ...state, player: { ...player, gold: player.gold + reward.ducats } }
    case 'xp': {
      const taught = gainXp(career, reward.xp)
      return { ...state, career: reward.skillPoint ? withSkillPoint(taught) : taught }
    }
    case 'goods': {
      const lot = addToLot(player.cargo[reward.goodId], reward.units, 0)
      return {
        ...state,
        player: { ...player, cargo: { ...player.cargo, [reward.goodId]: lot } },
      }
    }
    case 'provisions':
      return {
        ...state,
        stores: { ...stores, provisions: stores.provisions + reward.barrels * RATIONS_PER_BARREL },
      }
    case 'cannons':
      return { ...state, ship: { ...ship, cannons: ship.cannons + reward.cannons } }
  }
}

export const canClaim = (state: GameState, id: AchievementId): boolean =>
  isWaiting(state, id) && claimBar(state, achievement(id).reward) === undefined

/** Takes the reward of one achievement; the state comes back as it was if it cannot be taken. */
export const claimReward = (state: GameState, id: AchievementId): GameState => {
  if (!canClaim(state, id)) return state
  const paid = withReward(state, achievement(id).reward)
  const deeds = deedsOf(paid)
  return { ...paid, deeds: { ...deeds, claimed: [...deeds.claimed, id] } }
}

/** Takes every reward that can be taken here and now, one after another while there is room. */
export const claimAllRewards = (state: GameState): GameState =>
  ACHIEVEMENT_IDS.reduce(claimReward, state)

/** How many rewards `claimAllRewards` would hand over. */
export const claimableCount = (state: GameState): number =>
  (claimAllRewards(state).deeds?.claimed.length ?? 0) - (state.deeds?.claimed.length ?? 0)
