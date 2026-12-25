import { gainXp, levelOf } from '../engine/career.ts'
import { AVOIDED_QUIET_DAYS } from '../data/kraken.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import { NO_WONDERS } from '../engine/treasure.ts'
import {
  ambergrisPrice,
  whalePounds,
  whaleXp,
  whenItDives,
  type Landing,
  type WhaleMeeting,
} from '../engine/whale.ts'
import { dockedPort, skilledSpeed, type AtSeaError, type GameState } from './game.ts'
import { spareHands } from './treasure.ts'

/** The island that is a whale as the player meets it: land or pass by, gather, and sell the ambergris. */

const withWhale = (state: GameState, whale: WhaleMeeting): GameState => ({
  ...state,
  wonders: { ...(state.wonders ?? NO_WONDERS), whale },
})

/** Sails on past the island: nothing is lost, and the sea keeps quiet for a while. */
export const passWhale = (state: GameState): GameState => {
  if (state.wonders?.whale?.stage !== 'sighted') return state
  const { whale: _passed, ...rest } = state.wonders
  return { ...state, wonders: { ...rest, seaDays: QUIET_SEA_DAYS - AVOIDED_QUIET_DAYS } }
}

/** Lowers the boats and lands on it. */
export const landOnWhale = (state: GameState): GameState => {
  const whale = state.wonders?.whale
  if (whale?.stage !== 'sighted') return state
  return withWhale(state, { stage: 'ashore', seed: whale.seed })
}

/** Back from its back: with the boat's load, or with what floats after it has dived. */
export const finishLanding = (state: GameState, { share, dived }: Landing): GameState => {
  const whale = state.wonders?.whale
  if (whale?.stage !== 'ashore') return state
  const { seed } = whale
  const gathered = Math.round(whalePounds(seed, levelOf(state.career)) * share)
  const toll = dived
    ? whenItDives(seed, gathered, spareHands(state))
    : { pounds: gathered, lost: 0, drowned: 0 }
  const crew = { ...state.crew, sailors: state.crew.sailors - toll.drowned }
  return withWhale(
    {
      ...state,
      crew,
      shipSpeed: skilledSpeed(state.career, crew, state.ship.type),
      career: gainXp(state.career, whaleXp(share)),
      ...(toll.pounds > 0 && { ambergris: (state.ambergris ?? 0) + toll.pounds }),
    },
    { stage: 'over', seed, dived, ...toll },
  )
}

/** The captain has read what came of it; the seas fall quiet again. */
export const endWhale = (state: GameState): GameState =>
  state.wonders?.whale?.stage === 'over' ? { ...state, wonders: NO_WONDERS } : state

export type AmbergrisError = 'no-ambergris'

/** Sells all the ambergris to this port's apothecaries. */
export const sellAmbergrisHere = (
  state: GameState,
):
  | { ok: true; state: GameState; pounds: number; total: number }
  | { ok: false; error: AmbergrisError | AtSeaError } => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const { ambergris: pounds, ...rest } = state
  if (!pounds) return { ok: false, error: 'no-ambergris' }
  const total = pounds * ambergrisPrice(portId)
  return {
    ok: true,
    pounds,
    total,
    state: { ...rest, player: { ...state.player, gold: state.player.gold + total } },
  }
}
