import type { GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import {
  AMBERGRIS_PRICE,
  AMBERGRIS_TASTE,
  DIVE_CHANCE,
  DIVED_DEAD,
  DIVED_LOSS,
  HOURS_ASHORE,
  WHALE_CHANCE,
  WHALE_CHANCE_STEP,
  WHALE_DEEDS,
  WHALE_XP,
  type WhaleDeed,
} from '../data/whale.ts'
import { isOpenOcean } from './openSea.ts'
import { createRng, randomInt } from './rng.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** The island that is a whale: the sighting, the hours on its back, and the ambergris carried off. */

/** The party on the whale's back. */
export type Shore = {
  /** Hours gone since the landing. */
  hours: number
  /** How far the whale has been stirred: the more, the likelier it dives. */
  stir: number
  /** Ambergris in the boats: a share of all there is, 0 to 1. */
  share: number
}

export type WhaleMeeting = { seed: number } & (
  | { stage: 'sighted' }
  | { stage: 'ashore'; shore: Shore }
  | {
      stage: 'over'
      /** Whether it dived with the party still on its back. */
      dived: boolean
      /** Pounds brought away, and lost to the sea. */
      pounds: number
      lost: number
      drowned: number
    }
)

/** The day's chance to sight the island no chart shows. */
export const whaleChance = (wonders: Wonders, at: GeoPoint): number =>
  isWonderDue(wonders) && isOpenOcean(at)
    ? WHALE_CHANCE + (wonders.seaDays - QUIET_SEA_DAYS) * WHALE_CHANCE_STEP
    : 0

export const watchForWhale = (
  wonders: Wonders,
  { at, seed }: { at: GeoPoint; seed: number },
): Wonders =>
  createRng(seed + 97)() < whaleChance(wonders, at)
    ? { ...wonders, whale: { stage: 'sighted', seed } }
    : wonders

/** Pounds of ambergris the whale carries for a captain of this level. */
export const whalePounds = (seed: number, level: number): number => {
  const { min, max } = treasureRange(level)
  return Math.round(randomInt(createRng(seed + 53), min, max) / AMBERGRIS_PRICE)
}

export const isDusk = (shore: Shore): boolean => shore.hours >= HOURS_ASHORE

const stirAfter = (shore: Shore, deed: WhaleDeed): number =>
  Math.min(DIVE_CHANCE.length - 1, Math.max(0, shore.stir + WHALE_DEEDS[deed].stir))

/** Chance that it dives in the hour spent so. While everyone keeps still, it sleeps. */
export const diveRisk = (shore: Shore, deed: WhaleDeed): number =>
  deed === 'wait' ? 0 : (DIVE_CHANCE[stirAfter(shore, deed)] ?? 0) + WHALE_DEEDS[deed].risk

/** Whether there is any use in this now: ambergris left to take, or a restless whale to let sleep. */
export const canDo = (shore: Shore, deed: WhaleDeed): boolean =>
  !isDusk(shore) && (deed === 'wait' ? shore.stir > 0 : shore.share < 1)

/** An hour on the whale's back; undefined when it dives. */
export const spendHour = (seed: number, shore: Shore, deed: WhaleDeed): Shore | undefined => {
  if (!canDo(shore, deed)) return shore
  // Each hour has its own luck, whatever was done before it.
  if (createRng(seed + 7919 * (shore.hours + 1))() < diveRisk(shore, deed)) return undefined
  return {
    hours: shore.hours + 1,
    stir: stirAfter(shore, deed),
    share: Math.min(1, shore.share + WHALE_DEEDS[deed].share),
  }
}

/** It has dived: what of this many pounds is saved, and sailors not pulled out of the water. */
export const whenItDives = (
  seed: number,
  pounds: number,
  spareHands: number,
): { pounds: number; lost: number; drowned: number } => {
  const lost = Math.ceil(pounds * DIVED_LOSS)
  const toll = randomInt(createRng(seed + 71), DIVED_DEAD.min, DIVED_DEAD.max)
  return { pounds: pounds - lost, lost, drowned: Math.min(Math.max(0, spareHands), toll) }
}

export const whaleXp = (share: number): number => Math.round(WHALE_XP * share)

/** What the apothecaries of a port pay for a pound of ambergris: the same on every visit. */
export const ambergrisPrice = (portId: PortId): number => {
  const rng = createRng(PORT_IDS.indexOf(portId) * 6007 + 41)
  const taste = AMBERGRIS_TASTE.min + rng() * (AMBERGRIS_TASTE.max - AMBERGRIS_TASTE.min)
  return Math.round(AMBERGRIS_PRICE * taste)
}

/** Of these ports, the one that pays most. */
export const bestAmbergrisPort = (ports: readonly PortId[]): PortId | undefined =>
  ports.reduce<PortId | undefined>(
    (best, each) => (best && ambergrisPrice(best) >= ambergrisPrice(each) ? best : each),
    undefined,
  )
