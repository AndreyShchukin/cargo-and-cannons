import type { GeoPoint } from '../data/map.ts'
import { PORT_IDS, type PortId } from '../data/ports.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import {
  AMBERGRIS_PRICE,
  AMBERGRIS_TASTE,
  DIVED_DEAD,
  DIVED_LOSS,
  WHALE_CHANCE,
  WHALE_CHANCE_STEP,
  WHALE_XP,
} from '../data/whale.ts'
import { isOpenOcean } from './openSea.ts'
import { createRng, randomInt } from './rng.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** The island that is a whale: the sighting, the landing on its back, and the ambergris carried off. */

export type WhaleMeeting = { seed: number } & (
  | { stage: 'sighted' }
  | { stage: 'ashore' }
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

/** What the landing came to, as the live game leaves it: a share of the ambergris in the boat. */
export type Landing = { share: number; dived: boolean }

/** What the sailors gather by themselves, where the live game cannot be shown. */
export const GATHERED_UNSEEN: Landing = { share: 0.4, dived: false }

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
