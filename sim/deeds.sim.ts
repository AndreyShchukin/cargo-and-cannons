import { it } from 'vitest'
import { SHIP_ARMS } from '../src/data/battle.ts'
import { FEW_HANDS, SOUND_HULL } from '../src/data/achievements.ts'
import { NPCS, type NpcId } from '../src/data/fleet.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { autoBattle } from '../src/engine/deckBattle.ts'
import {
  BROADSIDES,
  canBoard,
  distance,
  foeHelm,
  inArc,
  onDeck,
  reachOf,
  startLive,
  stepLive,
  type Helm,
  type LiveBattle,
} from '../src/engine/liveBattle.ts'
import { npcProwess } from '../src/engine/npcCaptains.ts'
import { createGame, foeOf } from '../src/state/game.ts'

// How easily a captain without skills wins the battles two achievements ask for:
// with a handful of men, and with the hull all but whole.
// npx vitest run --config sim/vitest.config.ts sim/deeds.sim.ts --silent=false   (N=battles for each row, FOES=stella,anna)
const N = Number(process.env.N ?? 40)
const STEP = 1 / 30
const SECONDS = 300

/** Chases like a pirate, tears the rigging of a ship that runs, and boards when told to with the stronger crew. */
const steer = (battle: LiveBattle, isBoarder: boolean): Helm => {
  const { us, them } = battle
  const { rudder } = foeHelm({ ...battle, kind: 'pirate', us: them, them: us, boardWait: 99 })
  const isRunning = them.rigging > 0.5 && distance(us, them) < reachOf('chain')
  const shot = isRunning ? 'chain' : 'round'
  const fire = BROADSIDES.find(
    (side) => us.reload[side] === 0 && inArc(us, side, them, reachOf(shot)),
  )
  const isStronger = us.sailors > them.sailors
  return {
    rudder,
    sails: 2,
    shot,
    ...(fire && { fire }),
    ...(isBoarder && isStronger && canBoard(battle) && { board: true }),
  }
}

const fight = (start: LiveBattle, isBoarder: boolean): LiveBattle => {
  let battle = start
  for (let i = 0; i < SECONDS / STEP && !battle.end; i++)
    battle = battle.grapple
      ? onDeck(battle, autoBattle)
      : stepLive(battle, steer(battle, isBoarder), STEP)
  return battle
}

/** From the ship every captain begins with to one that hunts pirates. */
const US: { type: ShipTypeId; cannons: number; sailors: number }[] = [
  { type: 'hoy', cannons: 2, sailors: 9 },
  { type: 'hoy', cannons: 2, sailors: 12 },
  { type: 'dhow', cannons: 4, sailors: 10 },
  { type: 'caravel', cannons: 6, sailors: 12 },
  { type: 'caravel', cannons: 6, sailors: 25 },
  { type: 'fluyt', cannons: 6, sailors: 25 },
  { type: 'frigate', cannons: 24, sailors: 130 },
]
const FOES = (process.env.FOES ?? 'nordstjernen,stella,anna,sale-rover').split(',') as NpcId[]

it('daring and sound victories', () => {
  for (const foe of FOES) {
    const theirProwess = npcProwess(foeOf(createGame(1), foe))
    const { cannons, crew } = SHIP_ARMS[foe]
    console.log(`--- ${foe}: ${NPCS[foe].type}, ${cannons} guns, ${crew} men`)
    for (const { type, cannons: guns, sailors } of US) {
      const cells = [false, true].map((isBoarder) => {
        let won = 0
        let daring = 0
        let sound = 0
        for (let seed = 1; seed <= N; seed++) {
          const { end, us } = fight(
            startLive({
              foe,
              ourAttack: true,
              ship: { type, hull: SHIP_TYPES[type].hull, cannons: guns },
              sailors,
              speed: SHIP_TYPES[type].speed,
              theirProwess,
              seed: seed * 7919,
            }),
            isBoarder,
          )
          if (end !== 'sunk' && end !== 'captured') continue
          won++
          if (us.sailors < FEW_HANDS) daring++
          if (us.hull >= us.maxHull * SOUND_HULL) sound++
        }
        const share = (value: number) => `${Math.round((value / N) * 100)}%`
        return `${isBoarder ? 'boards' : 'guns'}: won ${share(won)}, few hands ${share(daring)}, sound ${share(sound)}`
      })
      console.log(`${type} ${guns} guns ${sailors} men   ${cells.join('   ')}`)
    }
  }
})
