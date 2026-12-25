import {
  NAVIGATOR_STORM_CUT,
  STORM_CARGO_CHANCE,
  STORM_FULL_HOLD_CARGO_CHANCE,
} from '../data/events.ts'
import type { GoodId } from '../data/goods.ts'
import { SHIP_TYPES } from '../data/ships.ts'
import { cargoLossFactorOf, stormFactorOf } from '../engine/career.ts'
import { helpOf } from '../engine/crew.ts'
import { tallied } from '../engine/deeds.ts'
import {
  goodsAboard,
  stormCargoChance,
  stormFactor,
  wornFactor,
  type SeaEvent,
} from '../engine/events.ts'
import { createRng } from '../engine/rng.ts'
import { tollOf, type Stake, type StormRun } from '../engine/stormGame.ts'
import { weatherStorm, type GameState } from './game.ts'

/** The storm as the player meets it: take the helm, or leave it to the crew and to chance. */

export type StormEvent = Extract<SeaEvent, { kind: 'storm' }>

/** What came of a storm: the ship after it, and what to tell the captain. */
export type Weathered = { state: GameState; event: StormEvent }

/** The good that lies nearest the hatch in this storm, if there is any aboard. */
export const goodAtStake = ({ storm, player }: GameState): GoodId | undefined => {
  if (!storm) return undefined
  if (storm.event.washedOverboard) return storm.event.washedOverboard.goodId
  const goods = goodsAboard(player)
  return goods[Math.floor(createRng(storm.seed)() * goods.length)]
}

/** What the waves can take from this ship, by the same rules as a storm left to chance. */
export const stakeOf = (state: GameState): Stake => {
  const { ship, crew, career, player } = state
  const build = stormFactor(SHIP_TYPES[ship.type].hull)
  const goodId = goodAtStake(state)
  return {
    hull: SHIP_TYPES[ship.type].hull,
    hullNow: ship.hull,
    sailors: crew.sailors,
    goods: goodId ? player.cargo[goodId].quantity : 0,
    hullFactor:
      build *
      wornFactor(ship) *
      (1 - NAVIGATOR_STORM_CUT * helpOf(crew, 'navigator')) *
      stormFactorOf(career),
    // A hold crammed to the hatches loses the most; one with room to spare, less.
    goodsFactor:
      build *
      cargoLossFactorOf(career) *
      (stormCargoChance(player) / Math.max(STORM_CARGO_CHANCE, STORM_FULL_HOLD_CARGO_CHANCE)),
  }
}

/** The captain goes to the helm. */
export const takeHelm = (state: GameState): GameState =>
  state.storm ? { ...state, storm: { ...state.storm, stage: 'helm' } } : state

/** The crew sees to it, and chance decides. */
export const trustCrew = (state: GameState): Weathered | undefined =>
  state.storm && { state: weatherStorm(state, state.storm.event), event: state.storm.event }

/** The storm has been steered through: what struck her is lost, and nothing else. */
export const finishStorm = (state: GameState, run: StormRun): Weathered | undefined => {
  if (state.storm?.stage !== 'helm') return undefined
  const toll = tollOf(run, stakeOf(state))
  const goodId = goodAtStake(state)
  const event: StormEvent = {
    kind: 'storm',
    hullLost: toll.hull,
    ...(goodId && toll.goods > 0 && { washedOverboard: { goodId, quantity: toll.goods } }),
    ...(toll.sailors > 0 && { sailorsLost: toll.sailors }),
    helm: { waves: run.waves.length, struck: run.met.filter(({ struck }) => struck).length },
  }
  const weathered = weatherStorm(state, event)
  return { state: { ...weathered, deeds: tallied(weathered.deeds, 'storms') }, event }
}
