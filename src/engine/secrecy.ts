import {
  FREE_CITY_MERCHANT_PAUSE_DAYS,
  FREE_CITY_MERCHANT_STAY_DAYS,
  type EndingId,
} from '../data/endings.ts'
import { FREE_CITY_NEWCOMERS_FACTOR } from '../data/freeCity.ts'
import {
  FREE_PORT_MERCHANT_LOSS,
  FREE_PORT_MERCHANT_PAUSE_SHARE,
  FREE_PORT_MERCHANT_STAY_DAYS,
  FREE_PORT_NEWCOMERS_FACTOR,
} from '../data/freePort.ts'
import { GOODS, type GoodId } from '../data/goods.ts'
import type { PortId } from '../data/ports.ts'
import {
  BOAT_LOSS,
  FULL_SECRECY,
  LIGHT_LOSS_DAYS,
  LIGHT_LOWEST,
  MERCHANT_DAYS,
  MERCHANT_GOODS,
  MERCHANT_LOSS,
  MERCHANT_PRICE_SHARE,
  MERCHANT_STAY_DAYS,
  MERCHANT_WORTH,
  NEWCOMERS,
  NEWCOMERS_DAYS,
  RUMOUR_GAIN,
  RUMOUR_PAUSE_DAYS,
  SECRECY_LOG_DAYS,
  SECRECY_ZONES,
  SIGHTED_LOSS,
  SIGHTED_PAUSE_DAYS,
  WATCH_GAIN_DAYS,
  type SecrecyZone,
} from '../data/secrecy.ts'
import type { BoatChoice } from '../data/village.ts'
import { createRng } from './rng.ts'

/** Why the scale moved; every move has its reason, and the captain can read it. */
export const SECRECY_REASONS = [
  'settlers',
  'fleet',
  'boat',
  'merchant',
  'sighted',
  'light',
  'watch',
  'rumour',
  /** Don Enrique's brig off the island, and the merchant who serves him. */
  'brig',
  'spy',
  /** The free city's own flag and coin. */
  'flag',
  'coin',
] as const

export type SecrecyReason = (typeof SECRECY_REASONS)[number]

/** Who saw the captain near the island: a passing ship, or the king's brig that waits there. */
export type Witness = 'sighted' | 'brig'

export type SecrecyChange = {
  day: number
  reason: SecrecyReason
  change: number
  /** Where the false tale was told. */
  portId?: PortId
}

/** A foreign merchant at the quay, and what is left of the goods brought. */
export type Merchant = { cameOn: number; goodId: GoodId; units: number }

export type Lamp = 'lit' | 'dark'

export type Secrecy = {
  level: number
  /** The last month's changes, oldest first. */
  log: readonly SecrecyChange[]
  /** What was decided about the lighthouse, and when; undefined until it is. */
  lamp?: { state: Lamp; since: number }
  merchant?: Merchant
  /** The second one, at the other berth of a port. */
  otherMerchant?: Merchant
  /** Days of the last merchant, sighting, newcomers and false tale. */
  merchantOn?: number
  sightedOn?: number
  crowdOn?: number
  rumourOn?: number
  /** The city's story has ended: the scale rests where it is for good. */
  isOver?: true
}

/** Where foreign merchants lie; the second berth is a port's alone. */
export const BERTHS = ['merchant', 'otherMerchant'] as const

export type Berth = (typeof BERTHS)[number]

/** The merchants in the harbour now, each at a berth. */
export const merchantsOf = (secrecy: Secrecy): { berth: Berth; merchant: Merchant }[] =>
  BERTHS.flatMap((berth) => {
    const merchant = secrecy[berth]
    return merchant ? [{ berth, merchant }] : []
  })

/** The secret as the small town takes it over from the village. */
export const createSecrecy = (choice: BoatChoice | undefined): Secrecy => ({
  level: FULL_SECRECY - (choice ? BOAT_LOSS[choice] : 0),
  log: [],
})

export const zoneOf = ({ level }: Secrecy): SecrecyZone =>
  SECRECY_ZONES.find(({ from }) => level >= from)?.id ?? 'known'

/** Moves the scale, as far as it can go, and writes down why. */
export const withChange = (secrecy: Secrecy, entry: SecrecyChange): Secrecy => {
  if (secrecy.isOver) return secrecy
  const level = Math.min(FULL_SECRECY, Math.max(0, secrecy.level + entry.change))
  const change = level - secrecy.level
  return change === 0 ? secrecy : { ...secrecy, level, log: [...secrecy.log, { ...entry, change }] }
}

const isDue = (last: number, day: number, pause: number): boolean => day >= last + pause

/** Once in so many days since the lamp was lit or put out. */
const isLampDay = ({ since }: { since: number }, day: number, pause: number): boolean =>
  day > since && (day - since) % pause === 0

const lampDay = (secrecy: Secrecy, day: number): Secrecy => {
  const { lamp, level } = secrecy
  if (!lamp) return secrecy
  if (lamp.state === 'lit')
    return isLampDay(lamp, day, LIGHT_LOSS_DAYS) && level > LIGHT_LOWEST
      ? withChange(secrecy, { day, reason: 'light', change: -1 })
      : secrecy
  return isLampDay(lamp, day, WATCH_GAIN_DAYS)
    ? withChange(secrecy, { day, reason: 'watch', change: 1 })
    : secrecy
}

const sightedDay = (secrecy: Secrecy, day: number, reason: Witness): Secrecy =>
  secrecy.sightedOn === undefined || isDue(secrecy.sightedOn, day, SIGHTED_PAUSE_DAYS)
    ? {
        ...withChange(secrecy, { day, reason, change: -SIGHTED_LOSS }),
        sightedOn: day,
      }
    : secrecy

/** The goods a merchant who comes on this day brings; the same day always brings the same. */
export const merchantOn = (day: number): Merchant => {
  const random = createRng(day * 6121 + 40_487)
  const goodId = MERCHANT_GOODS[Math.floor(random() * MERCHANT_GOODS.length)] ?? 'spices'
  return { cameOn: day, goodId, units: Math.round(MERCHANT_WORTH / GOODS[goodId].basePrice) }
}

/** What the merchant asks for a unit: rare goods, but no bargain. */
export const merchantPrice = ({ goodId }: Merchant): number =>
  Math.round(GOODS[goodId].basePrice * MERCHANT_PRICE_SHARE)

/** Merchants whose time is up sail away. */
const withoutSailed = (secrecy: Secrecy, day: number, stay: number): Secrecy => {
  const sailed = merchantsOf(secrecy).filter(({ merchant }) => day >= merchant.cameOn + stay)
  if (sailed.length === 0) return secrecy
  const next = { ...secrecy }
  for (const { berth } of sailed) delete next[berth]
  return next
}

/** How long a merchant stays, and how soon the next one comes; undefined where none is looked for. */
const tradeOf = (
  secrecy: Secrecy,
  { isPort, ending }: Today,
): { stay: number; pause: number | undefined } => {
  if (ending === 'free')
    return { stay: FREE_CITY_MERCHANT_STAY_DAYS, pause: FREE_CITY_MERCHANT_PAUSE_DAYS }
  const usual = ending === 'pirate' ? undefined : MERCHANT_DAYS[zoneOf(secrecy)]
  return isPort
    ? {
        stay: FREE_PORT_MERCHANT_STAY_DAYS,
        pause: usual && Math.round(usual * FREE_PORT_MERCHANT_PAUSE_SHARE),
      }
    : { stay: MERCHANT_STAY_DAYS, pause: usual }
}

const merchantDay = (secrecy: Secrecy, today: Today): Secrecy => {
  const { day, foundedOn, isPort } = today
  const { stay } = tradeOf(secrecy, today)
  const now = withoutSailed(secrecy, day, stay)
  const berth = (isPort ? BERTHS : BERTHS.slice(0, 1)).find((each) => !now[each])
  const { pause } = tradeOf(now, today)
  // The berth is cleared one day and taken another at the soonest.
  if (now !== secrecy || !berth || pause === undefined) return now
  if (!isDue(now.merchantOn ?? foundedOn, day, pause)) return now
  const loss = isPort ? FREE_PORT_MERCHANT_LOSS : MERCHANT_LOSS
  return {
    ...withChange(now, { day, reason: 'merchant', change: -loss }),
    [berth]: merchantOn(day),
    merchantOn: day,
  }
}

export type SecrecyDay = {
  secrecy: Secrecy
  /** People who found the way here today. */
  newcomers: number
}

type Today = {
  day: number
  foundedOn: number
  /** Set when someone saw the captain near the island today. */
  witness?: Witness | undefined
  /** The town is a port: two berths, and more people on the way. */
  isPort?: boolean
  /** The port is a free city: more people still. */
  isCity?: boolean
  /** Whichever flag the city raised in the end. */
  ending?: EndingId | undefined
}

const newcomersFactor = ({ isPort, isCity }: Today): number => {
  if (isCity) return FREE_CITY_NEWCOMERS_FACTOR
  return isPort ? FREE_PORT_NEWCOMERS_FACTOR : 1
}

/** A day of keeping the secret: the lamp, the ships that pass, the merchants and people who come. */
export const advanceSecrecy = (secrecy: Secrecy, today: Today): SecrecyDay => {
  const { day, foundedOn, witness } = today
  const kept = {
    ...secrecy,
    log: secrecy.log.filter((entry) => entry.day > day - SECRECY_LOG_DAYS),
  }
  const lamp = lampDay(kept, day)
  const seen = witness ? sightedDay(lamp, day, witness) : lamp
  const traded = merchantDay(seen, today)
  const newcomers = (NEWCOMERS[zoneOf(traded)] ?? 0) * newcomersFactor(today)
  if (newcomers === 0 || !isDue(traded.crowdOn ?? foundedOn, day, NEWCOMERS_DAYS))
    return { secrecy: traded, newcomers: 0 }
  return { secrecy: { ...traded, crowdOn: day }, newcomers }
}

/** Days until the next false tale would be believed; 0 when one would be now. */
export const daysToRumour = ({ rumourOn }: Secrecy, day: number): number =>
  rumourOn === undefined ? 0 : Math.max(0, rumourOn + RUMOUR_PAUSE_DAYS - day)

/** The secret once the city's story has ended: known to all, or lost for good. */
export const settledSecrecy = (secrecy: Secrecy, ending: EndingId, day: number): Secrecy => {
  const { merchant, otherMerchant, ...rest } = secrecy
  const isTrading = ending === 'free' || ending === 'governor'
  return {
    ...rest,
    ...(isTrading && merchant && { merchant }),
    ...(isTrading && otherMerchant && { otherMerchant }),
    ...(ending === 'ghost' && { lamp: { state: 'dark', since: day } }),
    level: ending === 'ghost' ? FULL_SECRECY : 0,
    log: [],
    isOver: true,
  }
}

export const withRumour = (secrecy: Secrecy, day: number, portId: PortId): Secrecy => ({
  ...withChange(secrecy, { day, reason: 'rumour', change: RUMOUR_GAIN, portId }),
  rumourOn: day,
})

/** The month's changes gathered by reason, the latest first. */
export const monthOf = ({ log }: Secrecy): Omit<SecrecyChange, 'day'>[] => {
  const sums = new Map<string, Omit<SecrecyChange, 'day'>>()
  for (const { reason, change, portId } of log) {
    const key = `${reason}-${portId ?? ''}`
    const before = sums.get(key)
    sums.delete(key)
    sums.set(key, { reason, change: change + (before?.change ?? 0), ...(portId && { portId }) })
  }
  return [...sums.values()].reverse()
}
