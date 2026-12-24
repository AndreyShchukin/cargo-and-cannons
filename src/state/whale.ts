import type { WhaleDeed } from '../data/whale.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import { AVOIDED_QUIET_DAYS } from '../data/kraken.ts'
import { QUIET_SEA_DAYS } from '../data/treasure.ts'
import { NO_WONDERS } from '../engine/treasure.ts'
import {
  ambergrisPrice,
  spendHour,
  whalePounds,
  whaleXp,
  whenItDives,
  type Shore,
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
  return withWhale(state, {
    stage: 'ashore',
    seed: whale.seed,
    shore: { hours: 0, stir: 0, share: 0 },
  })
}

const poundsIn = (state: GameState, seed: number, { share }: Shore): number =>
  Math.round(whalePounds(seed, levelOf(state.career)) * share)

/** Pounds in the boats so far. */
export const poundsAshore = (state: GameState): number => {
  const whale = state.wonders?.whale
  return whale?.stage === 'ashore' ? poundsIn(state, whale.seed, whale.shore) : 0
}

const withAmbergris = (state: GameState, pounds: number): GameState =>
  pounds > 0 ? { ...state, ambergris: (state.ambergris ?? 0) + pounds } : state

/** Spends an hour on its back; it may dive under the party's feet. */
export const spendHourHere = (state: GameState, deed: WhaleDeed): GameState => {
  const whale = state.wonders?.whale
  if (whale?.stage !== 'ashore') return state
  const { seed, shore } = whale
  const next = spendHour(seed, shore, deed)
  if (next) return withWhale(state, { ...whale, shore: next })
  const toll = whenItDives(seed, poundsIn(state, seed, shore), spareHands(state))
  const crew = { ...state.crew, sailors: state.crew.sailors - toll.drowned }
  const after: GameState = {
    ...state,
    crew,
    shipSpeed: skilledSpeed(state.career, crew, state.ship.type),
    career: gainXp(state.career, whaleXp(shore.share)),
  }
  return withWhale(withAmbergris(after, toll.pounds), {
    stage: 'over',
    seed,
    dived: true,
    ...toll,
  })
}

/** Everyone back to the boats while it still sleeps, with all that was gathered. */
export const leaveWhale = (state: GameState): GameState => {
  const whale = state.wonders?.whale
  if (whale?.stage !== 'ashore') return state
  const pounds = poundsAshore(state)
  const career = gainXp(state.career, whaleXp(whale.shore.share))
  return withWhale(withAmbergris({ ...state, career }, pounds), {
    stage: 'over',
    seed: whale.seed,
    dived: false,
    pounds,
    lost: 0,
    drowned: 0,
  })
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
