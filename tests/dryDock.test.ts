import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SHIP_TYPE_IDS, SHIP_TYPES } from '../src/data/ships.ts'
import { createGame, repairHere, type GameState } from '../src/state/game.ts'
import { createRace, raceStep } from '../src/state/regatta.ts'
import { DryDock } from '../src/ui/dock/DryDock.tsx'
import {
  FIRST_BREAKS,
  holedCount,
  mended,
  STRAKES,
  strakePoints,
} from '../src/ui/dock/dockRules.ts'
import { ForSale, OnStocks } from '../src/ui/dock/Slipways.tsx'

const noop = () => {}

const inDock = (hull: number, cannons: number, gold: number): GameState => {
  const game = createGame(1)
  return {
    ...game,
    ship: { type: 'galleon', hull, cannons },
    player: { ...game.player, gold },
  }
}

const dock = (game: GameState): string =>
  renderToStaticMarkup(
    createElement(DryDock, {
      game,
      portId: 'lisbon',
      onRepair: noop,
      onBuyCannons: noop,
      onSellCannons: noop,
    }),
  )

const count = (text: string, part: string): number => text.split(part).length - 1

describe('the strakes of the hull', () => {
  it('shows none on a sound ship, all on a wreck, and one for a scratch', () => {
    for (const type of SHIP_TYPE_IDS) {
      const { hull } = SHIP_TYPES[type]
      expect(holedCount({ type, hull })).toBe(0)
      expect(holedCount({ type, hull: hull - 1 })).toBe(1)
      expect(holedCount({ type, hull: 0 })).toBe(STRAKES)
    }
  })

  it('closes one hole for each strake paid for, until she is whole', () => {
    let game = inDock(100, 0, 1_000_000)
    for (let holes = holedCount(game.ship); holes > 0; holes--) {
      const after = repairHere(game, strakePoints(game.ship.type))
      if (!after.ok) throw new Error(after.error)
      expect(holedCount(after.state.ship)).toBe(holes - 1)
      game = after.state
    }
    expect(game.ship.hull).toBe(SHIP_TYPES.galleon.hull)
  })

  it('makes whole the very strake that was touched', () => {
    const touched = FIRST_BREAKS[1] ?? 0
    const after = mended(FIRST_BREAKS, touched)
    expect(new Set(after).size).toBe(STRAKES)
    expect(after.slice(0, 2)).toEqual([FIRST_BREAKS[0], FIRST_BREAKS[2]])
  })
})

describe('the dry dock', () => {
  it('shows every hole and every gun port', () => {
    const shown = dock(inDock(210, 11, 100_000))
    expect(count(shown, 'strake is-holed')).toBe(2)
    expect(count(shown, 'gunport is-armed')).toBe(11)
    expect(count(shown, 'Поставити гармату')).toBe(SHIP_TYPES.galleon.gunPorts - 11)
    expect(shown).toContain('Залатати все')
  })

  it('offers nothing to a captain without money', () => {
    const shown = dock(inDock(210, 0, 0))
    expect(count(shown, 'disabled=""')).toBe(2 + 1 + SHIP_TYPES.galleon.gunPorts)
    expect(shown).toContain('грошей не бачу')
  })

  it('mends in a race, but leaves her guns alone', () => {
    const race = createRace(2973)
    const holed = { ...race, ship: { ...race.ship, hull: 1 }, player: { ...race.player, gold: 9000 } }
    const shown = dock(holed)
    expect(shown).toContain('strake is-holed')
    expect(shown).not.toContain('gunport')
    const points = strakePoints(holed.ship.type)
    const after = raceStep(holed, { kind: 'repair', points })
    expect(after?.ship.hull).toBe(1 + points)
    expect(after?.regatta?.journal).toEqual([{ kind: 'repair', points }])
    // A list of commands comes from outside: no part of a point, and none taken back.
    for (const wrong of [-5, 0, 0.5, NaN])
      expect(raceStep(holed, { kind: 'repair', points: wrong })).toBeUndefined()
  })

  it('has no repair to sell for a sound hull', () => {
    expect(dock(inDock(SHIP_TYPES.galleon.hull, 0, 1000))).not.toContain('Залатати')
  })
})

describe('the stocks and the quay', () => {
  it('lets the ordered ship go only when she is ready and in this port', () => {
    const order = (portId: 'lisbon' | 'antwerp', readyDay: number): string =>
      renderToStaticMarkup(
        createElement(OnStocks, {
          game: {
            ...createGame(1),
            day: 50,
            order: { portId, type: 'caravel', readyDay, paid: 1000 },
          },
          portId: 'lisbon',
          collect: { label: 'Забрати', onClick: noop },
          toFleet: { label: 'У флот', onClick: noop },
        }),
      )
    expect(order('lisbon', 50)).toContain('Забрати')
    expect(order('lisbon', 51)).not.toContain('Забрати')
    expect(order('antwerp', 50)).toContain('Забрати можна лише там')
    expect(order('antwerp', 50)).not.toContain('У флот')
  })

  it('has no book of ships where the yard only repairs', () => {
    const shown = renderToStaticMarkup(
      createElement(ForSale, { game: createGame(1), portId: 'elmina', onOpen: noop }),
    )
    expect(shown).toContain('лише лагодять')
    expect(shown).not.toContain('Креслення')
  })
})
