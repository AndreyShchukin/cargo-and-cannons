import type { Escort } from '../data/fleet.ts'
import {
  HARBOUR_BLAME_DAYS,
  KRUK_DAYS,
  KRUK_SECRECY,
  PARLEY_DAYS,
  PLUNDER_DAYS,
  PLUNDER_FIRST_DAYS,
  PLUNDER_PRICE_SHARE,
  PROWL_CHANCE,
  PROWL_WATCHED_CHANCE,
  RAID_HALT_DAYS,
  RAID_PAUSE_DAYS,
  RAID_SHARE,
  RAID_WARNING_DAYS,
  TRIBUTE_DAYS,
  TRIBUTE_PRICE,
  TRIBUTE_STEP,
  XEBEC_ESCORT,
  XEBEC_GONE_DAYS,
} from '../data/raiders.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import { merchantOn, zoneOf, type Merchant, type Secrecy } from './secrecy.ts'

/** Kruk's pirates and the small town: his offer, the peace, the raids. Nobody dies in them. */

export const KRUK_ANSWERS = ['harbour', 'tribute', 'refused'] as const

export type KrukAnswer = (typeof KRUK_ANSWERS)[number]

/** What a raid carried off. */
export type RaidLoot = { day: number; grain: number; goods: number }

export type Raiders = {
  /** Day Kruk first came; until then nobody has heard of him. */
  cameOn?: number
  /** He waits for the captain's word. */
  isWaiting?: true
  /** The last answer, while it holds. */
  answer?: { choice: KrukAnswer; day: number }
  /** How many times peace has been bought. */
  tributes?: number
  /** No raid is planned before this day; while he waits, the last day he does. */
  calmUntil: number
  /** The day of the raid the town already knows of. */
  raidOn?: number
  lastRaid?: RaidLoot
  /** The day the harbour was last held against him. */
  heldOn?: number
  /** Plunder for sale while his ships lie in the harbour. */
  plunder?: Merchant
  /** The xebec was beaten; another comes on this day. */
  xebecBackOn?: number
  /** Crooked Pieter: his debt is paid, or he has gone back to his own. */
  pieter?: { state: 'repaid' | 'left'; day: number }
}

export const NO_RAIDERS: Raiders = { calmUntil: 0 }

const without = <Key extends keyof Raiders>(raiders: Raiders, ...keys: Key[]): Raiders => {
  const next = { ...raiders }
  for (const key of keys) delete next[key]
  return next
}

export const isHarbourGiven = ({ answer }: Raiders): boolean => answer?.choice === 'harbour'

/** Whether peace is paid for. */
export const isPeaceBought = ({ answer, calmUntil }: Raiders, day: number): boolean =>
  answer?.choice === 'tribute' && day < calmUntil

export const tributePrice = ({ tributes = 0 }: Raiders): number =>
  TRIBUTE_PRICE + tributes * TRIBUTE_STEP

/** The city's story has ended without Kruk: he has no harbour here, and nothing to come for. */
export const withoutKruk = (raiders: Raiders, day: number): Raiders => ({
  ...without(raiders, 'isWaiting', 'answer', 'raidOn', 'plunder'),
  calmUntil: day,
})

/** The plunder on sale from this day; the same day always brings the same. */
const plunderOn = (day: number): Merchant => ({ ...merchantOn(day), cameOn: day })

export const plunderPrice = ({ goodId }: { goodId: GoodId }): number =>
  Math.round(GOODS[goodId].basePrice * PLUNDER_PRICE_SHARE)

const harbourDay = (raiders: Raiders, since: number, day: number): Raiders =>
  day > since && (day - since) % PLUNDER_DAYS === PLUNDER_FIRST_DAYS
    ? { ...raiders, plunder: plunderOn(day) }
    : raiders

type Today = {
  day: number
  foundedOn: number
  secrecy: Secrecy
  /** How long before a raid the town hears of it. */
  warning?: number
}

/** Kruk's day: he comes, comes again when the peace runs out, tires of waiting, or plans a raid. */
export const advanceRaiders = (
  raiders: Raiders,
  { day, foundedOn, secrecy, warning = RAID_WARNING_DAYS }: Today,
): Raiders => {
  if (raiders.cameOn === undefined)
    return secrecy.level < KRUK_SECRECY || day >= foundedOn + KRUK_DAYS
      ? { ...raiders, cameOn: day, isWaiting: true, calmUntil: day + PARLEY_DAYS }
      : raiders
  // Nobody answered him in time.
  if (raiders.isWaiting && raiders.raidOn === undefined && day >= raiders.calmUntil)
    return { ...without(raiders, 'isWaiting'), raidOn: day + warning }
  const { answer } = raiders
  if (answer?.choice === 'harbour') return harbourDay(raiders, answer.day, day)
  if (answer?.choice === 'tribute')
    return day < raiders.calmUntil
      ? raiders
      : { ...without(raiders, 'answer'), isWaiting: true, calmUntil: day + PARLEY_DAYS }
  return raiders.raidOn === undefined && day >= raiders.calmUntil && zoneOf(secrecy) === 'known'
    ? { ...raiders, raidOn: day + warning }
    : raiders
}

export const isRaidDay = ({ raidOn }: Raiders, day: number): boolean =>
  raidOn !== undefined && day >= raidOn

/** The raid is over: what was taken, and how long until another can be planned. */
export const withRaid = (raiders: Raiders, loot: RaidLoot): Raiders => ({
  ...without(raiders, 'raidOn'),
  lastRaid: loot,
  calmUntil: loot.day + RAID_PAUSE_DAYS,
})

/** Units left and units taken when the pirates have carried off their share. */
export const sacked = (
  units: number,
  share: number = RAID_SHARE,
): { left: number; taken: number } => {
  const taken = Math.floor(units * share)
  return { left: units - taken, taken }
}

/** After a raid the people mend what was broken before they build on. */
export const isWorkHalted = ({ lastRaid }: Raiders, day: number): boolean =>
  lastRaid !== undefined && day <= lastRaid.day + RAID_HALT_DAYS

/** Opens the harbour to Kruk, or buys peace from him. */
export const withAnswer = (
  raiders: Raiders,
  choice: 'harbour' | 'tribute',
  day: number,
): Raiders => {
  const settled: Raiders = {
    ...without(raiders, 'isWaiting', 'raidOn', 'plunder'),
    answer: { choice, day },
  }
  return choice === 'harbour'
    ? settled
    : {
        ...settled,
        tributes: (raiders.tributes ?? 0) + 1,
        calmUntil: day + TRIBUTE_DAYS,
      }
}

const isXebecGone = ({ xebecBackOn }: Raiders, day: number): boolean =>
  xebecBackOn !== undefined && day < xebecBackOn

/** Who sails into the harbour beside the frigate: nobody, if Pieter keeps his word or she is beaten. */
export const krukEscorts = (raiders: Raiders, day: number): readonly Escort[] =>
  raiders.pieter?.state === 'repaid' || isXebecGone(raiders, day) ? [] : [XEBEC_ESCORT]

export const withXebecBeaten = (raiders: Raiders, day: number): Raiders => ({
  ...raiders,
  xebecBackOn: day + XEBEC_GONE_DAYS,
})

/** After the battle in the harbour: held, or lost and a raid to come. Pieter leaves if his debt was not paid. */
export const withBattle = (
  raiders: Raiders,
  day: number,
  isHeld: boolean,
  warning: number = RAID_WARNING_DAYS,
): Raiders => {
  const met: Raiders = {
    ...without(raiders, 'isWaiting', 'plunder'),
    answer: { choice: 'refused', day },
    pieter: raiders.pieter ?? { state: 'left', day },
  }
  return isHeld
    ? { ...without(met, 'raidOn'), heldOn: day, calmUntil: day + RAID_PAUSE_DAYS }
    : { ...met, raidOn: day + warning }
}

/** How likely the xebec is to come upon the captain near the island today; 0 when she is not about. */
export const prowlChance = (raiders: Raiders, secrecy: Secrecy, day: number): number => {
  const zone = zoneOf(secrecy)
  const isAbout =
    raiders.cameOn !== undefined &&
    (zone === 'sought' || zone === 'known') &&
    !isHarbourGiven(raiders) &&
    !isPeaceBought(raiders, day) &&
    !isXebecGone(raiders, day)
  if (!isAbout) return 0
  return secrecy.lamp?.state === 'dark' ? PROWL_WATCHED_CHANCE : PROWL_CHANCE
}

/** Whether a good name fades today for the company the harbour keeps. */
export const isBlameDay = ({ answer }: Raiders, day: number): boolean =>
  answer?.choice === 'harbour' && day > answer.day && (day - answer.day) % HARBOUR_BLAME_DAYS === 0
