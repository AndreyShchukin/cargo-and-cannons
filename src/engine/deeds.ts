import {
  FEW_HANDS,
  LOAN_KEPT_DAYS,
  SERIOUS_SUM,
  SOUND_HULL,
  type AchievementId,
} from '../data/achievements.ts'
import type { PirateId } from '../data/battle.ts'
import { NPCS, type NpcId } from '../data/fleet.ts'
import type { GoodId } from '../data/goods.ts'
import { SHIP_TYPES, type ShipTypeId } from '../data/ships.ts'
import type { StateId } from '../data/states.ts'
import type { Bank, Matured } from './bank.ts'
import { isPirate, kindOf, type Battle, type Encounter } from './battle.ts'
import type { OwnedShip } from './shipyard.ts'

/**
 * What the captain has done that nothing else in the game remembers, and which
 * achievements it has brought. Kept from the update on: an older save starts
 * with empty counts.
 */
export type Deeds = {
  /** Ducats gained by trade in all; losses are not taken off. */
  profit: number
  /** The most gained by one sale. */
  bestSale: number
  /** Every good ever bought or sold on a market. */
  goods: readonly GoodId[]
  /** Times a great hold left port with no room to spare. */
  fullHolds: number
  /** Great contracts fulfilled. */
  contracts: number
  fairWinds: number
  /** Nautical miles under sail. */
  miles: number
  /** Deposits of a serious sum that lay to the end of their term. */
  deposits: number
  /** Loans of a serious sum repaid in full and in time. */
  loans: number
  /** Every type of ship the captain has commanded, the hoy he began with aside. */
  ships: readonly ShipTypeId[]
  /** Battles won: the enemy sunk or taken. */
  victories: number
  /** Pirate ships sunk or taken, those sailing in company counted too. */
  pirates: number
  /** Ships carried by boarding. */
  boardings: number
  /** Squadrons of three beaten in one battle. */
  squadrons: number
  /** Battles won against pirates and warships with the hull all but whole. */
  soundVictories: number
  /** Battles won with a handful of men. */
  daringVictories: number
  /** Times the ship got away from pirates. */
  escapes: number
  /** Taken ships sold to the prize court. */
  prizes: number
  /** Errands done for the magistrates, great contracts among them. */
  errands: number
  /** Passengers brought where they were going. */
  passengers: number
  /** Storms the captain has steered through in person. */
  storms: number
  /** Wreckage taken aboard. */
  wrecks: number
  /** The Dutchman's letters handed over. */
  letters: number
  /** Times the merchants staked a captain with neither money nor goods. */
  rescues: number
  /** Days with bread on the island since the last hungry one. */
  fedDays: number
  /** Stations of famous pirates where the captain has beaten whoever commanded. */
  famousPirates: readonly PirateId[]
  /** Countries that have ever called the captain a friend. */
  friends: readonly StateId[]
  /** The day each achievement was earned. */
  earned: Partial<Record<AchievementId, number>>
  /** Achievements whose reward has been taken. */
  claimed: readonly AchievementId[]
}

/** The counts that only ever have something added to them. */
const COUNTERS = [
  'fullHolds',
  'contracts',
  'fairWinds',
  'miles',
  'deposits',
  'loans',
  'victories',
  'pirates',
  'boardings',
  'squadrons',
  'soundVictories',
  'daringVictories',
  'escapes',
  'prizes',
  'errands',
  'passengers',
  'storms',
  'wrecks',
  'letters',
  'rescues',
  'fedDays',
] as const satisfies readonly (keyof Deeds)[]

type Counter = (typeof COUNTERS)[number]

/** Every count, each as `read` finds it. */
export const countersFrom = (read: (counter: Counter) => number): Record<Counter, number> =>
  Object.fromEntries(COUNTERS.map((counter) => [counter, read(counter)])) as Record<Counter, number>

export const NO_DEEDS: Deeds = {
  ...countersFrom(() => 0),
  profit: 0,
  bestSale: 0,
  goods: [],
  ships: [],
  famousPirates: [],
  friends: [],
  earned: {},
  claimed: [],
}

/** Adds to one of the counts. */
export const tallied = (deeds: Deeds = NO_DEEDS, counter: Counter, by = 1): Deeds => ({
  ...deeds,
  [counter]: deeds[counter] + by,
})

/** Puts `item` on a list of different things, once. */
export const noted = <T>(list: readonly T[], item: T): readonly T[] =>
  list.includes(item) ? list : [...list, item]

export const noteBought = (deeds: Deeds = NO_DEEDS, goodId: GoodId): Deeds => ({
  ...deeds,
  goods: noted(deeds.goods, goodId),
})

export const noteSold = (deeds: Deeds = NO_DEEDS, goodId: GoodId, profit: number): Deeds => ({
  ...deeds,
  goods: noted(deeds.goods, goodId),
  profit: deeds.profit + Math.max(0, profit),
  bestSale: Math.max(deeds.bestSale, profit),
})

/** How many of these deposits were of a sum worth waiting for. */
export const seriousDeposits = (matured: readonly Matured[]): number =>
  matured.filter(({ contract }) => contract.principal >= SERIOUS_SUM).length

/** Loans of a serious sum in `before` that are paid off in `after`, in time and not on the spot. */
export const loansSettled = (before: Bank, after: Bank, day: number): number =>
  before.contracts.filter(
    ({ kind, id, principal, signed, ends }) =>
      kind === 'loan' &&
      principal >= SERIOUS_SUM &&
      day <= ends &&
      day - signed >= LOAN_KEPT_DAYS &&
      !after.contracts.some((contract) => contract.id === id),
  ).length

/** A day on the island: one more with bread, or a hungry one that starts the count again. */
export const noteIslandDay = (deeds: Deeds = NO_DEEDS, isFed: boolean): Deeds => ({
  ...deeds,
  fedDays: isFed ? deeds.fedDays + 1 : 0,
})

const TAKEN: readonly unknown[] = ['sunk', 'captured']

/** The captains known by name in every port; Kruk of the island is another story. */
const isFamous = (foe: NpcId): foe is PirateId => isPirate(foe) && 'captain' in NPCS[foe]

/** What a battle that has just ended adds to the record; `hands` is the crew that fought its end. */
export const noteBattle = (
  deeds: Deeds = NO_DEEDS,
  { foe, end }: Battle,
  { escorts = [], escortFates = [] }: Encounter,
  { ship, hands }: { ship: OwnedShip; hands: number },
): Deeds => {
  const isPirateFoe = kindOf(foe) === 'pirate'
  if (end === 'escaped') return isPirateFoe ? tallied(deeds, 'escapes') : deeds
  if (end === 'beaten' || end === undefined) return deeds
  const isWon = TAKEN.includes(end)
  const fates = [end, ...escortFates]
  const beaten = fates.filter((fate) => TAKEN.includes(fate)).length
  const isSquadronBeaten =
    isWon && escorts.length >= 2 && escortFates.length > 0 && !escortFates.includes('afloat')
  return {
    ...deeds,
    victories: deeds.victories + (isWon ? 1 : 0),
    pirates: deeds.pirates + (isPirateFoe ? beaten : 0),
    boardings: deeds.boardings + fates.filter((fate) => fate === 'captured').length,
    squadrons: deeds.squadrons + (isSquadronBeaten ? 1 : 0),
    soundVictories:
      deeds.soundVictories +
      (isWon && kindOf(foe) !== 'trader' && ship.hull >= SHIP_TYPES[ship.type].hull * SOUND_HULL ? 1 : 0),
    daringVictories: deeds.daringVictories + (isWon && hands < FEW_HANDS ? 1 : 0),
    famousPirates: isWon && isFamous(foe) ? noted(deeds.famousPirates, foe) : deeds.famousPirates,
  }
}
