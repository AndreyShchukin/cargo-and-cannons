import type { LiftId } from '../data/galleon.ts'
import type { GeoPoint } from '../data/map.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import {
  diverPrice,
  galleonXp,
  hearOfGalleon,
  isDivingOver,
  isOverWreck,
  liftedGold,
  liftFrom,
  lowerBell,
  raiseBell,
  type Galleon,
} from '../engine/galleon.ts'
import { NO_WONDERS, wonderSeed } from '../engine/treasure.ts'
import {
  dockedPort,
  eatAtSea,
  passDay,
  shipPosition,
  skilledSpeed,
  type AtSeaError,
  type GameState,
} from './game.ts'
import { pilotHere, spareHands, type DigDayOutcome } from './treasure.ts'

/** The sunken galleon as the player works her: the diver's word, the bell, the silver on deck. */

/** What the old diver in this port's tavern asks today, if he is there; never beside the old pilot. */
export const diverHere = (state: GameState): number | undefined => {
  const portId = dockedPort(state)
  if (!portId || pilotHere(state)) return undefined
  return diverPrice(state.wonders ?? NO_WONDERS, {
    portId,
    day: state.day,
    level: levelOf(state.career),
  })
}

export type DiverError = 'no-diver' | 'not-enough-gold'

/** Pays the diver to put the wreck on the chart. */
export const payDiverHere = (
  state: GameState,
): { ok: true; state: GameState } | { ok: false; error: DiverError | AtSeaError } => {
  const portId = dockedPort(state)
  if (!portId) return { ok: false, error: 'at-sea' }
  const price = diverHere(state)
  if (price === undefined) return { ok: false, error: 'no-diver' }
  if (state.player.gold < price) return { ok: false, error: 'not-enough-gold' }
  const galleon = hearOfGalleon(portId, wonderSeed(state.rngState, state.day))
  if (!galleon) return { ok: false, error: 'no-diver' }
  return {
    ok: true,
    state: {
      ...state,
      player: { ...state.player, gold: state.player.gold - price },
      wonders: { seaDays: 0, galleon },
    },
  }
}

const withGalleon = (state: GameState, galleon: Galleon): GameState => ({
  ...state,
  wonders: { ...(state.wonders ?? NO_WONDERS), galleon },
})

/** Whether the ship is over the wreck: at `at` under way, or where she lies. */
export const isOffGalleon = (state: GameState, at: GeoPoint = shipPosition(state)): boolean =>
  state.location.kind === 'sea' &&
  state.wonders?.galleon !== undefined &&
  isOverWreck(state.wonders.galleon, at)

/** Makes the bell ready. The ship must lie at anchor over the wreck. */
export const moorHere = (state: GameState): GameState => {
  const galleon = state.wonders?.galleon
  if (!galleon || galleon.isMoored || state.voyage || state.encounter || !isOffGalleon(state))
    return state
  return withGalleon(state, { ...galleon, isMoored: true })
}

/** Lets the bell down for the day: the world goes on and the crew eats. */
export const diveHere = (state: GameState): DigDayOutcome | undefined => {
  const galleon = state.wonders?.galleon
  if (!galleon?.isMoored || galleon.dive || isDivingOver(galleon)) return undefined
  const day = eatAtSea(passDay(state))
  const after = { ...day.state, daysAtSea: day.state.daysAtSea + 1 }
  return { ...day, state: withGalleon(after, lowerBell(galleon)) }
}

/** Sends the divers from the bell for one more load. */
export const liftHere = (state: GameState, lift: LiftId): GameState => {
  const galleon = state.wonders?.galleon
  if (!galleon?.dive) return state
  const next = liftFrom(galleon, lift, spareHands(state))
  const drowned = next.parted?.drowned ?? 0
  const after = withGalleon(state, next)
  if (drowned === 0) return after
  const crew = { ...state.crew, sailors: state.crew.sailors - drowned }
  return { ...after, crew, shipSpeed: skilledSpeed(state.career, crew, state.ship.type) }
}

/** Winds the bell up with all that lies in it. */
export const raiseHere = (state: GameState): GameState => {
  const galleon = state.wonders?.galleon
  return galleon?.dive ? withGalleon(state, raiseBell(galleon)) : state
}

/**
 * Weighs anchor. Before the first dive the wreck stays on the chart for another day;
 * afterwards what is on deck is shared out and the sea keeps the rest.
 */
export const leaveGalleon = (state: GameState): GameState => {
  const galleon = state.wonders?.galleon
  if (!galleon?.isMoored || galleon.dive) return state
  if (galleon.dives === 0) {
    const { isMoored: _weighed, ...waiting } = galleon
    return withGalleon(state, waiting)
  }
  const gold = liftedGold(galleon, galleon.raised, levelOf(state.career))
  return {
    ...state,
    player: { ...state.player, gold: state.player.gold + gold },
    career: gainXp(state.career, galleonXp(galleon.raised)),
    wonders: NO_WONDERS,
  }
}

/** Gives the wreck up for good; the next rare thing may come after a quiet while. */
export const dropGalleon = (state: GameState): GameState =>
  state.wonders?.galleon && !state.wonders.galleon.isMoored
    ? { ...state, wonders: NO_WONDERS }
    : state
