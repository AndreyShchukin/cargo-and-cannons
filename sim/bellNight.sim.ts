import { it } from 'vitest'
import { CITY_ALLIES, CROWN_ALLIES, KRUK_ALLY, PIETER_ALLY, type Ally } from '../src/data/bellNight.ts'
import { SQUADRON_IDS } from '../src/data/fleet.ts'
import { SHIP_TYPES, type ShipTypeId } from '../src/data/ships.ts'
import { NO_PROWESS } from '../src/engine/battle.ts'
import { asEscort } from '../src/engine/bellNight.ts'
import { startLive } from '../src/engine/liveBattle.ts'
import { npcProwess } from '../src/engine/npcCaptains.ts'
import { createGame, foeOf } from '../src/state/game.ts'
import { fight } from './harbourBot.ts'

// Whether the city can hold its harbour on the night of the bell, by who came to help.
// npx vitest run --config sim/vitest.config.ts sim/bellNight.sim.ts --silent=false
// N=battles for each row; SHIPS=fluyt,frigate picks the captain's ships.
const N = Number(process.env.N ?? 24)
const SHIPS = (process.env.SHIPS?.split(',') ?? ['fluyt', 'frigate']) as ShipTypeId[]

const HELP: [string, readonly Ally[]][] = [
  ['city only', CITY_ALLIES],
  ['+ two crowns', [...CITY_ALLIES, CROWN_ALLIES.england, CROWN_ALLIES.venice]],
  [
    'everybody',
    [...CITY_ALLIES, KRUK_ALLY, PIETER_ALLY, CROWN_ALLIES.england, CROWN_ALLIES.venice],
  ],
]

it('the battle on the night of the bell', () => {
  const start = createGame(1)
  const theirProwess = npcProwess(foeOf(start, 'kings-flagship'))
  const skilled = npcProwess(foeOf(start, 'widows-lot'))
  const rows: string[] = []
  for (const type of SHIPS) {
    const { gunPorts, crew, hull, speed } = SHIP_TYPES[type]
    for (const [captain, prowess, isWary] of [
      ['no skills', NO_PROWESS, false],
      ['skilled, wary', skilled, true],
    ] as const)
      for (const ships of [1, 2, 3])
        for (const [name, allies] of HELP) {
          let held = 0
          let hullLeft = 0
          let seconds = 0
          let allyLeft = 0
          const ends: Record<string, number> = {}
          for (let seed = 1; seed <= N; seed++) {
            const battle = fight(
              startLive({
                foe: 'kings-flagship',
                isHarbour: true,
                hasFort: true,
                ship: { type, hull, cannons: gunPorts },
                sailors: crew.max,
                speed,
                prowess,
                theirProwess,
                allies,
                escorts: SQUADRON_IDS.slice(1, ships).map(asEscort),
                seed: seed * 7919,
              }),
              isWary,
              false,
            )
            const end = battle.end ?? 'none'
            ends[end] = (ends[end] ?? 0) + 1
            if (end !== 'beaten' && end !== 'escaped' && end !== 'none') held++
            hullLeft += battle.us.hull / hull
            seconds += battle.time
            allyLeft += (battle.allies ?? []).filter(({ leftAt }) => leftAt !== undefined).length
          }
          rows.push(
            `${type}, ${captain}, ${ships} foes, ${name}: held ${Math.round((held / N) * 100)}%, hull left ${Math.round((hullLeft / N) * 100)}%, ${Math.round(seconds / N)} s, allies gone ${(allyLeft / N).toFixed(1)} ${JSON.stringify(ends)}`,
          )
        }
  }
  console.log(rows.join('\n'))
})
