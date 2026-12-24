import { KRAKEN_CARGO_SHARE, KRAKEN_XP } from '../data/kraken.ts'
import { GOOD_IDS } from '../data/goods.ts'
import { KRAKEN_RELIC } from '../data/relics.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { takeCargo } from '../engine/battle.ts'
import { gainXp, levelOf } from '../engine/career.ts'
import { withDrill } from '../engine/crew.ts'
import type { KrakenEnd, KrakenSetup } from '../engine/kraken.ts'
import {
  krakenGold,
  pulledOutOf,
  withoutKraken,
  type KrakenResult,
} from '../engine/krakenMeeting.ts'
import { chargesOf, withCharges } from '../engine/supplies.ts'
import type { Cargo } from '../engine/trade.ts'
import { NO_WONDERS } from '../engine/treasure.ts'
import { prowessHere, sailingSpeed, skilledSpeed, type GameState } from './game.ts'
import { withRelic } from './treasure.ts'

/** The Kraken as the player meets it: hold the course or turn away, fight, and sail on. */

/** The captain has seen the signs and sails on into the dark water. */
export const holdCourse = (state: GameState): GameState => {
  const { wonders } = state
  if (wonders?.kraken?.stage !== 'omen') return state
  return { ...state, wonders: { ...wonders, kraken: { ...wonders.kraken, held: true } } }
}

/** Goes round the dark water, or away from a beast that cannot be fought: nothing is lost. */
export const turnFromKraken = (state: GameState): GameState => {
  const { wonders } = state
  if (!wonders?.kraken || wonders.kraken.stage === 'over') return state
  return { ...state, wonders: withoutKraken(wonders) }
}

/** The ship and crew as they go into the fight; undefined when there is none. */
export const krakenSetupHere = (state: GameState): KrakenSetup | undefined => {
  const kraken = state.wonders?.kraken
  if (kraken?.stage !== 'fight') return undefined
  return {
    ship: state.ship,
    sailors: state.crew.sailors,
    speed: sailingSpeed(state),
    charges: chargesOf(state.stores, state.ship.cannons),
    prowess: prowessHere(state),
    seed: kraken.seed,
  }
}

/** How the fight left the ship. */
export type KrakenOutcome = {
  end: KrakenEnd
  hull: number
  sailors: number
  chargesUsed: number
}

const unitsIn = (cargo: Cargo): number => GOOD_IDS.reduce((sum, id) => sum + cargo[id].quantity, 0)

/** The fight is over: hull, men and powder as they were left, then the hoard or the losses. */
export const finishKraken = (state: GameState, outcome: KrakenOutcome): GameState => {
  const { wonders, player, crew, ship } = state
  const kraken = wonders?.kraken
  if (kraken?.stage !== 'fight') return state
  const isSlain = outcome.end === 'slain'
  const isBeaten = outcome.end === 'beaten'
  const standing = Math.min(crew.sailors, Math.max(0, Math.round(outcome.sailors)))
  const lost = crew.sailors - standing
  const pulledOut = pulledOutOf(lost)
  const sailors = standing + pulledOut
  const cargo = isBeaten ? takeCargo(player.cargo, KRAKEN_CARGO_SHARE) : player.cargo
  const gold = isSlain ? krakenGold(kraken.seed, levelOf(state.career)) : 0
  const result: KrakenResult = {
    end: outcome.end,
    gold,
    drowned: lost - pulledOut,
    pulledOut,
    cargoLost: unitsIn(player.cargo) - unitsIn(cargo),
  }
  const hull = Math.min(SHIP_TYPES[ship.type].hull, Math.max(1, Math.round(outcome.hull)))
  const left = withDrill(crew, sailors, sailors, crew.drill)
  const after: GameState = {
    ...state,
    player: { ...player, cargo, gold: player.gold + gold },
    ship: { ...ship, hull, ...(isBeaten && { brokenMast: true as const }) },
    crew: left,
    stores: withCharges(
      state.stores,
      ship.type,
      ship.cannons,
      -Math.max(0, Math.round(outcome.chargesUsed)),
    ),
    shipSpeed: skilledSpeed(state.career, left, ship.type),
    wonders: { ...wonders, seaDays: 0, kraken: { ...kraken, stage: 'over', result } },
  }
  if (!isSlain) return after
  const career = gainXp({ ...state.career, krakens: (state.career.krakens ?? 0) + 1 }, KRAKEN_XP)
  return withRelic({ ...after, career }, KRAKEN_RELIC)
}

/** The captain has read what came of it; the seas fall quiet again. */
export const leaveKraken = (state: GameState): GameState =>
  state.wonders?.kraken?.stage === 'over' ? { ...state, wonders: NO_WONDERS } : state
