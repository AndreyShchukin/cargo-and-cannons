import {
  grippingArm,
  isUnderBlow,
  krakenAimed,
  lashOf,
  stepKraken,
  type KrakenFight,
  type KrakenHelm,
} from '../src/engine/kraken.ts'
import { BROADSIDES, turnBetween, bearingTo } from '../src/engine/liveBattle.ts'

export const STEP = 1 / 30

/** A middling captain: fires when something bears, turns a beam to the head, chops and ducks in time. */
export const steer = (fight: KrakenFight): KrakenHelm => {
  const { us, head, time } = fight
  const grip = grippingArm(fight)
  const aimed = krakenAimed(fight)
  const headUp = head.state === 'up' || head.state === 'rising'
  const side = BROADSIDES.find((s) => aimed[s] && us.reload[s] === 0)
  const threat = fight.arms.find((arm) => arm.state === 'rearing' && isUnderBlow(arm, us))
  let rudder = 0
  const target = headUp ? head : fight.arms.find(({ state }) => state === 'up')
  if (target) {
    const off = turnBetween(us.heading, bearingTo(us, target))
    const want = off > 0 ? off - Math.PI / 2 : off + Math.PI / 2
    rudder = Math.abs(want) < 0.15 ? 0 : Math.sign(want)
  }
  if (threat) rudder = 1
  return {
    rudder,
    sails: 2,
    shot: headUp ? 'round' : 'chain',
    ...(side && !grip && { fire: side }),
    chop: grip !== undefined && lashOf(grip, time) < 0.35,
  }
}

export const play = (start: KrakenFight, helm: (fight: KrakenFight) => KrakenHelm): KrakenFight => {
  let fight = start
  for (let i = 0; i < 600 / STEP && !fight.end; i++) fight = stepKraken(fight, helm(fight), STEP)
  return fight
}
