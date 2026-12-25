import { it } from 'vitest'
import { STORM_CREW_LOSS } from '../src/data/events.ts'
import { WAVE_KINDS } from '../src/data/stormGame.ts'
import { rollSeaEvent } from '../src/engine/events.ts'
import { createRng } from '../src/engine/rng.ts'
import { createShip } from '../src/engine/shipyard.ts'
import { tollOf, type Stake } from '../src/engine/stormGame.ts'
import { addToLot, createPlayer } from '../src/engine/trade.ts'
import { SAILORS, sailorAtHelm, workStorm, type Sailor } from './stormBot.ts'

/** How hard the storm is, and whether taking the helm pays against leaving it to the crew. */

const STORMS = 400
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length)
const share = (x: number) => `${Math.round(x * 100)}%`.padStart(5)

/** A middling ship: storms fall on her with a factor of about one. */
const SHIP = createShip('fluyt')
const CREW = 20
const GOODS = 100
const STAKE: Stake = { hull: SHIP.hull, hullNow: SHIP.hull, sailors: CREW, goods: GOODS }

const line = (name: string, tolls: { hull: number; sailors: number; goods: number }[]) =>
  `${name.padEnd(10)} hull ${(mean(tolls.map((t) => t.hull / SHIP.hull)) * 100).toFixed(1).padStart(5)}%  sailors ${mean(tolls.map((t) => t.sailors)).toFixed(2)}  goods ${mean(tolls.map((t) => t.goods)).toFixed(1).padStart(5)}`

it('the storm at the helm', () => {
  const out = [`crew loss at most ${STORM_CREW_LOSS.max}`]
  const player = createPlayer()
  const rng = createRng(4)
  const chance = Array.from({ length: 200000 }, () =>
    rollSeaEvent(
      {
        at: { lat: 45.5, lon: -5 },
        daysAtSea: 3,
        player: { ...player, holdCapacity: 200, cargo: { ...player.cargo, wine: addToLot(player.cargo.wine, GOODS, 500) } },
        ship: SHIP,
        crew: { sailors: CREW },
      },
      rng,
    ),
  ).flatMap((event) =>
    event?.kind === 'storm'
      ? [{ hull: event.hullLost, sailors: event.sailorsLost ?? 0, goods: event.washedOverboard?.quantity ?? 0 }]
      : [],
  )
  out.push(line('crew', chance))
  for (const [name, sailor] of Object.entries(SAILORS) as [string, Sailor][]) {
    const runs = Array.from({ length: STORMS }, (_, seed) =>
      workStorm(seed * 977 + 5, sailorAtHelm(seed, sailor)),
    )
    out.push(line(name, runs.map((run) => tollOf(run, STAKE))))
    const met = runs.flatMap((run) => run.met)
    const missed = (list: typeof met) => share(mean(list.map(({ struck }) => (struck ? 1 : 0))))
    out.push(
      `           missed ${missed(met)}  ${WAVE_KINDS.map((kind) => `${kind} ${missed(met.filter((m) => m.kind === kind))}`).join('  ')}  first half ${missed(met.filter((m) => m.id < 6))} second ${missed(met.filter((m) => m.id >= 6))}  clean ${share(mean(runs.map((run) => (run.met.some((m) => m.struck) ? 0 : 1))))}`,
    )
  }
  console.log(out.join('\n'))
})
