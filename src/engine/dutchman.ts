import {
  DUTCHMAN_CHANCE,
  DUTCHMAN_CHANCE_STEP,
  DUTCHMAN_OFFSHORE,
  LETTERS_WORTH,
  LETTERS_XP,
  POST_VOYAGE,
  SEAL,
  SOAKED,
  WHISPER_DAYS,
} from '../data/dutchman.ts'
import { PORT_POSITIONS, type GeoPoint } from '../data/map.ts'
import { OPEN_PORT_IDS, type PortId } from '../data/ports.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import { postOf, type DeckEnd, type DeckRun } from './ghostDeck.ts'
import { findSeaPath } from './navigation.ts'
import { milesToLand } from './openSea.ts'
import { createRng, randomInt } from './rng.ts'
import { distanceBetween } from './travel.ts'
import { isWonderDue, treasureRange, type Wonders } from './treasure.ts'

/** The Flying Dutchman: the meeting before dawn, the hour aboard, and the letters carried to port. */

/** What the hour aboard her came to, as the live game leaves it. */
export type Boarding = {
  /** Share of all the letters carried away. */
  share: number
  end: DeckEnd
  hasLantern: boolean
}

export type Dutchman = {
  seed: number
  /** The port the letters are for. */
  port: PortId
} & (
  | { stage: 'sighted' }
  | { stage: 'aboard' }
  | ({ stage: 'over' } & Boarding)
  | {
      stage: 'carrying'
      share: number
      /** Days since the letters came aboard. */
      days: number
      /** The letters whisper by night, and the captain has to choose; or it has been settled, and how. */
      whisper?: 'now' | 'sealed' | 'bill' | 'dust'
    }
)

/** Whether the captain has something to choose, play or read before sailing on. */
export const isDutchmanNear = (dutchman: Dutchman | undefined): boolean =>
  dutchman !== undefined && (dutchman.stage !== 'carrying' || dutchman.whisper === 'now')

/** The day's chance that she comes out of the fog. */
export const dutchmanChance = (wonders: Wonders, at: GeoPoint): number =>
  isWonderDue(wonders) && milesToLand(at) >= DUTCHMAN_OFFSHORE
    ? DUTCHMAN_CHANCE + (wonders.seaDays - QUIET_SEA_DAYS) * DUTCHMAN_CHANCE_STEP
    : 0

/** How many likely ports are tried: looking for a way by sea is slow. */
const PORT_TRIES = 8

/** A port within a fair voyage of here where somebody still waits for the letters. */
export const postPort = (at: GeoPoint, seed: number): PortId | undefined => {
  const rng = createRng(seed + 13)
  return OPEN_PORT_IDS.filter((id) => {
    const miles = distanceBetween(PORT_POSITIONS[id], at)
    return miles >= POST_VOYAGE.min && miles <= POST_VOYAGE.max
  })
    .map((id) => ({ id, turn: rng() }))
    .sort((a, b) => a.turn - b.turn)
    .slice(0, PORT_TRIES)
    .find(({ id }) => {
      const path = findSeaPath(at, PORT_POSITIONS[id])
      return path !== undefined && path.distance <= POST_VOYAGE.max
    })?.id
}

export const watchForDutchman = (
  wonders: Wonders,
  { at, seed }: { at: GeoPoint; seed: number },
): Wonders => {
  if (createRng(seed + 151)() >= dutchmanChance(wonders, at)) return wonders
  const port = postPort(at, seed)
  return port ? { ...wonders, dutchman: { stage: 'sighted', seed, port } } : wonders
}

/** What the captain brings back over the plank, or out of the water. */
export const boardingOf = (run: DeckRun): Boarding => {
  const end = run.end ?? 'left'
  return {
    share: postOf(run) * (end === 'left' ? 1 : 1 - SOAKED),
    end,
    hasLantern: end === 'left' && run.hasCaptainsLetter,
  }
}

/** A few letters handed across the rail, where the live game cannot be shown. */
export const BOARDED_UNSEEN: Boarding = { share: 0.4, end: 'left', hasLantern: false }

/** Ducats the letters bring in port, for a captain of this level. */
export const lettersGold = (seed: number, level: number, share: number): number => {
  const { min, max } = treasureRange(level)
  return Math.round(randomInt(createRng(seed + 53), min, max) * LETTERS_WORTH * share)
}

export const lettersXp = (share: number): number => Math.round(LETTERS_XP * share)

/** Another day under way with the letters: before long they begin to whisper. */
export const carryLetters = (wonders: Wonders): Wonders => {
  const { dutchman } = wonders
  if (dutchman?.stage !== 'carrying') return wonders
  const days = dutchman.days + 1
  const isWhispering = dutchman.whisper === undefined && days >= WHISPER_DAYS
  return {
    ...wonders,
    dutchman: { ...dutchman, days, ...(isWhispering && { whisper: 'now' as const }) },
  }
}

/** What lies under the seal, settled by the letters alone. */
export const underSeal = (seed: number): 'bill' | 'dust' =>
  createRng(seed + 83)() < SEAL.luck ? 'bill' : 'dust'
