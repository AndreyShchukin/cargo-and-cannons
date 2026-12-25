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
] as const

export type SecrecyReason = (typeof SECRECY_REASONS)[number]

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
  /** Days of the last merchant, sighting, newcomers and false tale. */
  merchantOn?: number
  sightedOn?: number
  crowdOn?: number
  rumourOn?: number
}

/** The secret as the small town takes it over from the village. */
export const createSecrecy = (choice: BoatChoice | undefined): Secrecy => ({
  level: FULL_SECRECY - (choice ? BOAT_LOSS[choice] : 0),
  log: [],
})

export const zoneOf = ({ level }: Secrecy): SecrecyZone =>
  SECRECY_ZONES.find(({ from }) => level >= from)?.id ?? 'known'

/** Moves the scale, as far as it can go, and writes down why. */
export const withChange = (secrecy: Secrecy, entry: SecrecyChange): Secrecy => {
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

const sightedDay = (secrecy: Secrecy, day: number): Secrecy =>
  secrecy.sightedOn === undefined || isDue(secrecy.sightedOn, day, SIGHTED_PAUSE_DAYS)
    ? {
        ...withChange(secrecy, { day, reason: 'sighted', change: -SIGHTED_LOSS }),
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

const merchantDay = (secrecy: Secrecy, day: number, foundedOn: number): Secrecy => {
  const { merchant } = secrecy
  if (merchant) {
    if (day < merchant.cameOn + MERCHANT_STAY_DAYS) return secrecy
    const { merchant: _sailed, ...rest } = secrecy
    return rest
  }
  const pause = MERCHANT_DAYS[zoneOf(secrecy)]
  if (pause === undefined || !isDue(secrecy.merchantOn ?? foundedOn, day, pause)) return secrecy
  return {
    ...withChange(secrecy, { day, reason: 'merchant', change: -MERCHANT_LOSS }),
    merchant: merchantOn(day),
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
  /** A foreign ship saw the captain near the island today. */
  isSighted: boolean
}

/** A day of keeping the secret: the lamp, the ships that pass, the merchants and people who come. */
export const advanceSecrecy = (
  secrecy: Secrecy,
  { day, foundedOn, isSighted }: Today,
): SecrecyDay => {
  const kept = {
    ...secrecy,
    log: secrecy.log.filter((entry) => entry.day > day - SECRECY_LOG_DAYS),
  }
  const lamp = lampDay(kept, day)
  const seen = isSighted ? sightedDay(lamp, day) : lamp
  const traded = merchantDay(seen, day, foundedOn)
  const newcomers = NEWCOMERS[zoneOf(traded)] ?? 0
  if (newcomers === 0 || !isDue(traded.crowdOn ?? foundedOn, day, NEWCOMERS_DAYS))
    return { secrecy: traded, newcomers: 0 }
  return { secrecy: { ...traded, crowdOn: day }, newcomers }
}

/** Days until the next false tale would be believed; 0 when one would be now. */
export const daysToRumour = ({ rumourOn }: Secrecy, day: number): number =>
  rumourOn === undefined ? 0 : Math.max(0, rumourOn + RUMOUR_PAUSE_DAYS - day)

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
