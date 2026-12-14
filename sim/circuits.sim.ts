import { it } from 'vitest'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPE_IDS, type ShipTypeId } from '../src/data/ships.ts'
import { allLegs, balanceVerdict, bestCircuits, runningCost } from './circuits.ts'

const SHIPS = (process.env.SHIPS?.split(',') ?? SHIP_TYPE_IDS) as readonly ShipTypeId[]
const PORTS = (process.env.PORTS?.split(',') ?? PORT_IDS) as readonly PortId[]
const MAX_LEGS = Number(process.env.LEGS ?? 4)
const STORE_DAYS = Number(process.env.STORE_DAYS ?? 40)

/**
 * Best trading circuit per ship and per set of regions, in net ducats a day,
 * and whether each region is within ±20% of Europe (the owner's balance rule).
 */
it('best circuit per ship and region', () => {
  for (const type of SHIPS) {
    const circuits = bestCircuits(allLegs(type, PORTS), runningCost(type), {
      maxLegs: MAX_LEGS,
      storeDays: STORE_DAYS,
    })
    for (const verdict of balanceVerdict(circuits)) {
      const circuit = circuits.get(verdict.key)
      console.log(
        `${type.padEnd(9)} ${verdict.key.padEnd(16)} ${String(Math.round(verdict.perDay)).padStart(5)}/day` +
          ` ${(verdict.ratio * 100).toFixed(0).padStart(4)}% ${verdict.ok ? 'ok ' : 'OFF'}` +
          ` ${circuit?.days ?? 0}d ${circuit?.ports.join(' > ') ?? ''}`,
      )
    }
  }
}, 1_800_000)
