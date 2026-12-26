import {
  FALSE_TRAILS,
  MEETING_PORT,
  TRUE_COURSE_STANDING,
  type FalseTrailId,
  type SaldanaAnswer,
} from '../data/saldana.ts'
import { changeStanding } from '../engine/reputation.ts'
import {
  canSendAstray,
  isWaitingAtTable,
  sendAstray,
  withAnswer,
  type Saldana,
} from '../engine/saldana.ts'
import { merchantsOf, type Berth } from '../engine/secrecy.ts'
import { endingOf, saldanaOf, secrecyOf, withSaldana, withSecrecy } from '../engine/village.ts'
import { dockedPort, type GameState } from './game.ts'
import { villageHere, withVillage } from './village.ts'

/** Don Enrique as the player deals with him: his letters, his map, his table and his merchant. */

/** His search, while it goes on: whichever flag was raised in the end, he has nothing left to look for. */
export const saldanaNow = ({ island }: GameState): Saldana | undefined =>
  island?.village && !endingOf(island.village) ? saldanaOf(island.village) : undefined

const changed = (state: GameState, saldana: Saldana): GameState => {
  const village = state.island?.village
  return village ? withVillage(state, withSaldana(village, saldana)) : state
}

/** Each pin in his map comes with a letter, and they are read in their order. */
export const isSaldanaLetterDue = (state: GameState): boolean => {
  const saldana = saldanaNow(state)
  return saldana !== undefined && saldana.lettersRead < saldana.traces.length
}

export const withLetterRead = (state: GameState): GameState => {
  const saldana = saldanaNow(state)
  return saldana && isSaldanaLetterDue(state)
    ? changed(state, { ...saldana, lettersRead: saldana.lettersRead + 1 })
    : state
}

/** Puts a false pin into his map; only on the island, where the copy of it lies. */
export const layFalseTrail = (state: GameState, trail: FalseTrailId): GameState => {
  const saldana = saldanaNow(state)
  const { price } = FALSE_TRAILS[trail]
  const { player } = state
  if (!villageHere(state) || !saldana || !canSendAstray(saldana, trail)) return state
  if (player.gold < price) return state
  return changed(
    { ...state, player: { ...player, gold: player.gold - price } },
    sendAstray(saldana, trail, state.day),
  )
}

/** Whether he waits at a table for the captain to come. */
export const isSaldanaWaiting = (state: GameState): boolean => {
  const saldana = saldanaNow(state)
  return saldana !== undefined && isWaitingAtTable(saldana)
}

/** He waits, and the captain is in that very port. */
export const isMeetingHere = (state: GameState): boolean =>
  dockedPort(state) === MEETING_PORT && isSaldanaWaiting(state)

/** The captain's word at the table; it cannot be taken back. */
export const answerSaldana = (state: GameState, answer: SaldanaAnswer): GameState => {
  const saldana = saldanaNow(state)
  if (!saldana || !isMeetingHere(state)) return state
  const told = changed(state, withAnswer(saldana, answer, state.day))
  return answer === 'true'
    ? {
        ...told,
        reputation: changeStanding(told.reputation, 'spain', TRUE_COURSE_STANDING),
      }
    : told
}

/** The berth of the merchant who measures the harbour for him, while that merchant is there. */
export const spyBerth = (state: GameState): Berth | undefined => {
  const village = state.island?.village
  const secrecy = village && secrecyOf(village)
  const spyOn = saldanaNow(state)?.spyOn
  if (!secrecy || spyOn === undefined) return undefined
  return merchantsOf(secrecy).find(({ merchant }) => merchant.cameOn === spyOn)?.berth
}

/** Shows the spy out before anything useful is written down. */
export const expelSpy = (state: GameState): GameState => {
  const village = villageHere(state)
  const secrecy = village && secrecyOf(village)
  const berth = spyBerth(state)
  if (!village || !secrecy || !berth) return state
  const { [berth]: _gone, ...rest } = secrecy
  return withVillage(state, withSecrecy(village, rest))
}
