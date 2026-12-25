import { SEAL } from '../data/dutchman.ts'
import { AVOIDED_QUIET_DAYS } from '../data/kraken.ts'
import { DUTCHMAN_RELIC } from '../data/relics.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import { tallied } from '../engine/deeds.ts'
import {
  lettersGold,
  lettersXp,
  underSeal,
  type Boarding,
  type Dutchman,
} from '../engine/dutchman.ts'
import { NO_WONDERS } from '../engine/treasure.ts'
import { dockedPort, type GameState } from './game.ts'
import { withRelic } from './treasure.ts'

/** The Flying Dutchman as the player meets her: go aboard or sail on, carry the letters, hand them over. */

const withDutchman = (state: GameState, dutchman: Dutchman): GameState => ({
  ...state,
  wonders: { ...(state.wonders ?? NO_WONDERS), dutchman },
})

/** Sails on into the fog: nothing is lost, and the sea keeps quiet for a while. */
export const passDutchman = (state: GameState): GameState => {
  if (state.wonders?.dutchman?.stage !== 'sighted') return state
  const { dutchman: _passed, ...rest } = state.wonders
  return { ...state, wonders: { ...rest, seaDays: QUIET_SEA_DAYS - AVOIDED_QUIET_DAYS } }
}

/** Over the plank. */
export const boardDutchman = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'sighted') return state
  return withDutchman(state, { ...dutchman, stage: 'aboard' })
}

/** Back on one's own deck, with the letters and perhaps her captain's lantern. */
export const finishBoarding = (state: GameState, boarding: Boarding): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'aboard') return state
  const { seed, port } = dutchman
  const after = withDutchman(state, { seed, port, stage: 'over', ...boarding })
  return boarding.hasLantern ? withRelic(after, DUTCHMAN_RELIC) : after
}

/** The captain has read what came of it: the letters go into the cabin, if there are any. */
export const stowLetters = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'over') return state
  const { seed, port, share } = dutchman
  return share > 0
    ? withDutchman(state, { stage: 'carrying', seed, port, share, days: 0 })
    : { ...state, wonders: NO_WONDERS }
}

/** Leaves the whispering letters be. */
export const keepSeals = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'carrying' || dutchman.whisper !== 'now') return state
  return withDutchman(state, { ...dutchman, whisper: 'sealed' })
}

/** Breaks one seal: a bill of exchange good for ducats at once, or dust that spoils other letters too. */
export const breakSeal = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'carrying' || dutchman.whisper !== 'now') return state
  const { seed, share } = dutchman
  const whisper = underSeal(seed)
  if (whisper === 'dust')
    return withDutchman(state, { ...dutchman, whisper, share: share * (1 - SEAL.loss) })
  const gold = lettersGold(seed, levelOf(state.career), share * SEAL.bill)
  return withDutchman(
    { ...state, player: { ...state.player, gold: state.player.gold + gold } },
    { ...dutchman, whisper },
  )
}

/** What handing the letters over here would bring; undefined where nobody waits for them. */
export const lettersDueHere = (state: GameState): number | undefined => {
  const dutchman = state.wonders?.dutchman
  if (dutchman?.stage !== 'carrying' || dockedPort(state) !== dutchman.port) return undefined
  return lettersGold(dutchman.seed, levelOf(state.career), dutchman.share)
}

/** Hands the letters over in the port they are for. */
export const deliverLetters = (state: GameState): GameState => {
  const dutchman = state.wonders?.dutchman
  const gold = lettersDueHere(state)
  if (dutchman?.stage !== 'carrying' || gold === undefined) return state
  return {
    ...state,
    player: { ...state.player, gold: state.player.gold + gold },
    career: gainXp(state.career, lettersXp(dutchman.share)),
    deeds: tallied(state.deeds, 'letters'),
    wonders: NO_WONDERS,
  }
}

/** Gives the letters to the sea. */
export const dropLetters = (state: GameState): GameState =>
  state.wonders?.dutchman?.stage === 'carrying' ? { ...state, wonders: NO_WONDERS } : state
