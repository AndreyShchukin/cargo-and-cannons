import { describe, expect, it } from 'vitest'
import {
  DRIFT_SPEED,
  OFFICERS,
  RESCUE_STAKE,
  SAILOR_HIRE_PRICE,
  SAILOR_POOL,
  SAILOR_WAGE,
  SPARE_SAILORS,
  type OfficerRole,
} from '../src/data/crew.ts'
import { PORT_IDS, type PortId } from '../src/data/ports.ts'
import { SHIP_TYPES } from '../src/data/ships.ts'
import {
  crewSpeedFactor,
  isShortHanded,
  dailyWages,
  dismissSailors,
  fitCrew,
  hireOfficer,
  hireSailors,
  officerAdvance,
  officersInTavern,
  payWages,
  sailorsLeft,
  sailorsToHire,
  shipSpeedWith,
  tradeTerms,
  rescueBroke,
  withDrill,
} from '../src/engine/crew.ts'
import { createPlayer, quoteBuy, quoteSell, type Player } from '../src/engine/trade.ts'
import { createGame, hireOfficerHere, hireSailorsHere, passDay } from '../src/state/game.ts'

const rich = (gold = 100_000): Player => ({ ...createPlayer(), gold })

/** A day and port where an officer of this role sits in the tavern. */
const findOfficer = (role: OfficerRole): { portId: PortId; day: number } => {
  for (let day = 1; day < 200; day++)
    for (const portId of PORT_IDS)
      if (officersInTavern(portId, day).some((each) => each.role === role)) return { portId, day }
  throw new Error(`no ${role} in 200 days`)
}

describe('sailors in the tavern', () => {
  it('number between half and all of the port’s pool, the same all day', () => {
    for (const portId of PORT_IDS) {
      const count = sailorsToHire(portId, 5)
      expect(count).toBeGreaterThanOrEqual(SAILOR_POOL[portId] / 2)
      expect(count).toBeLessThanOrEqual(SAILOR_POOL[portId])
      expect(sailorsToHire(portId, 5)).toBe(count)
    }
  })

  it('cost to sign on, thin out the tavern and fill only the berths there are', () => {
    const crew = { sailors: 6 }
    const hired = hireSailors({
      player: rich(),
      crew,
      type: 'hoy',
      portId: 'lisbon',
      day: 3,
      quantity: 4,
    })
    if (!hired.ok) throw new Error(hired.error)
    expect(hired.crew.sailors).toBe(10)
    expect(hired.player.gold).toBe(100_000 - 4 * SAILOR_HIRE_PRICE)
    expect(sailorsLeft(hired.crew, 'lisbon', 3)).toBe(sailorsToHire('lisbon', 3) - 4)
    expect(sailorsLeft(hired.crew, 'lisbon', 4)).toBe(sailorsToHire('lisbon', 4))
    const tooMany = hireSailors({
      player: rich(),
      crew: hired.crew,
      type: 'hoy',
      portId: 'lisbon',
      day: 3,
      quantity: 3,
    })
    expect(tooMany).toEqual({ ok: false, error: 'no-berths' })
  })

  it('go back to the tavern when put ashore', () => {
    const hired = hireSailors({
      player: rich(),
      crew: { sailors: 6 },
      type: 'hoy',
      portId: 'genoa',
      day: 2,
      quantity: 5,
    })
    if (!hired.ok) throw new Error(hired.error)
    const ashore = dismissSailors(hired.player, hired.crew, 2)
    if (!ashore.ok) throw new Error(ashore.error)
    expect(ashore.crew.sailors).toBe(9)
    expect(sailorsLeft(ashore.crew, 'genoa', 2)).toBe(sailorsToHire('genoa', 2) - 3)
  })
})

describe('officers', () => {
  it('sit in some taverns some days and ask an advance', () => {
    const { portId, day } = findOfficer('navigator')
    const hired = hireOfficer(rich(1000), { sailors: 6 }, portId, day, 'navigator')
    if (!hired.ok) throw new Error(hired.error)
    expect(hired.crew.navigator?.role).toBe('navigator')
    expect(hired.player.gold).toBe(1000 - officerAdvance('navigator'))
    expect(hireOfficer(hired.player, hired.crew, portId, day, 'navigator')).toEqual({
      ok: false,
      error: 'already-aboard',
    })
  })

  it('a navigator speeds the ship and a merchant gets better prices', () => {
    const navigator = { role: 'navigator', name: 'Ян' } as const
    expect(crewSpeedFactor({ sailors: 6, navigator }, 'hoy')).toBeCloseTo(1.15)
    const game = createGame(1)
    const merchant = { role: 'merchant', name: 'Лука' } as const
    const terms = tradeTerms({ sailors: 6, merchant })
    expect(quoteBuy(game.market, 'lisbon', 'wine', 20, terms)).toBeLessThan(
      quoteBuy(game.market, 'lisbon', 'wine', 20),
    )
    expect(quoteSell(game.market, 'lisbon', 'wine', 20, terms)).toBeGreaterThan(
      quoteSell(game.market, 'lisbon', 'wine', 20),
    )
  })
})

describe('a short-handed ship', () => {
  it('only drifts below her least crew, navigator or not', () => {
    const navigator = { role: 'navigator', name: 'Ян' } as const
    expect(isShortHanded({ sailors: SHIP_TYPES.hoy.crew.min }, 'hoy')).toBe(false)
    expect(isShortHanded({ sailors: SHIP_TYPES.hoy.crew.min - 1 }, 'hoy')).toBe(true)
    expect(shipSpeedWith({ sailors: SHIP_TYPES.hoy.crew.min }, 'hoy')).toBe(SHIP_TYPES.hoy.speed)
    expect(shipSpeedWith({ sailors: 3, navigator }, 'hoy')).toBe(DRIFT_SPEED)
    expect(shipSpeedWith({ sailors: 0 }, 'galleon')).toBe(DRIFT_SPEED)
  })

  it('puts hands ashore that a smaller ship cannot berth', () => {
    expect(fitCrew({ sailors: 50 }, 'hoy').sailors).toBe(SHIP_TYPES.hoy.crew.max)
  })
})

describe('wages', () => {
  it('are paid every day', () => {
    const crew = { sailors: 10, merchant: { role: 'merchant', name: 'Лука' } } as const
    expect(dailyWages(crew)).toBe(10 * SAILOR_WAGE + OFFICERS.merchant.wage)
    expect(payWages(rich(100), crew, true).player.gold).toBe(100 - dailyWages(crew))
  })

  it('unpaid in port, send sailors and every officer ashore; at sea the crew waits', () => {
    const crew = { sailors: 10, navigator: { role: 'navigator', name: 'Ян' } } as const
    const atSea = payWages(rich(0), crew, false)
    expect(atSea.crew).toEqual(crew)
    const inPort = payWages(rich(0), crew, true)
    expect(inPort.deserted).toBe(2)
    expect(inPort.crew).toEqual({ sailors: 8 })
  })
})

describe('the crew in the game', () => {
  it('starts with the hoy’s least crew and two spare hands, and is hired in the port', () => {
    const game = createGame(2)
    expect(game.crew.sailors).toBe(SHIP_TYPES.hoy.crew.min + SPARE_SAILORS)
    const hired = hireSailorsHere(game, 2)
    if (!hired.ok) throw new Error(hired.error)
    expect(hired.state.crew.sailors).toBe(SHIP_TYPES.hoy.crew.min + SPARE_SAILORS + 2)
    expect(passDay(hired.state).state.player.gold).toBeLessThan(hired.state.player.gold)
  })

  it('takes a navigator aboard and sails faster', () => {
    const { portId, day } = findOfficer('navigator')
    const game = { ...createGame(2), day, location: { kind: 'port', portId } } as const
    const hired = hireOfficerHere(game, 'navigator')
    if (!hired.ok) throw new Error(hired.error)
    expect(hired.state.shipSpeed).toBe(Math.round(SHIP_TYPES.hoy.speed * 1.15))
  })
})

describe('a broke captain is never stranded', () => {
  it('gets the least crew and a small stake when broke with an empty hold', () => {
    const player = { ...createPlayer(), gold: 20 }
    const { player: after, crew } = rescueBroke(player, { sailors: 0 }, 'hoy')
    expect(crew.sailors).toBe(SHIP_TYPES.hoy.crew.min)
    expect(after.gold).toBe(RESCUE_STAKE)
  })

  it('leaves a captain with money alone', () => {
    const player = { ...createPlayer(), gold: 500 }
    expect(rescueBroke(player, { sailors: 0 }, 'hoy').crew.sailors).toBe(0)
  })
})

describe('seasoned men in the crew', () => {
  it('new hands come aboard green and thin the seasoned share', () => {
    const crew = withDrill({ sailors: 20 }, 20, 20, { seasoned: 0.5, veteran: 0.25 })
    expect(crew.drill).toEqual({ seasoned: 0.5, veteran: 0.25 })
    expect(withDrill(crew, 40, 20, crew.drill).drill).toEqual({ seasoned: 0.25, veteran: 0.125 })
  })

  it('losing men keeps the shares, and a green crew stores nothing', () => {
    expect(withDrill({ sailors: 20 }, 10, 20, { seasoned: 0.5, veteran: 0 }).drill).toEqual({ seasoned: 0.5, veteran: 0 })
    expect(withDrill({ sailors: 20 }, 25, 20, undefined).drill).toBeUndefined()
  })
})
